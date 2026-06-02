const cron = require("node-cron");
const { chromium } = require("playwright");
const fetch = require("node-fetch");
const path = require("path");

const FB_STATE_PATH = path.resolve(__dirname, "fb_state.json");
const DJANGO_API = "http://127.0.0.1:8000/api/prospects/ingest/";
const MAX_POSTS = 30;
const CRON_SCHEDULE = "*/30 * * * *";
const HEADLESS = process.env.SCRAPER_HEADLESS === "true";

const GROUPS = [
  "https://www.facebook.com/groups/1494416699026734/",
  "https://www.facebook.com/groups/1525111035935268/",
];

function getGroupIdFromUrl(groupUrl) {
  const match = String(groupUrl || "").match(/groups\/(\d+)/i);
  return match ? match[1] : "";
}

const BUY_KEYWORDS = [
  "need", "needed", "looking", "want", "buy", "urgent", "urgently", "required",
  "price", "budget", "purchase", "searching", "wanted", "require", "req",
  "seller", "sellers", "lagbe", "chai", "kinbo", "nibo", "khujchi", "dorkar"
];

const CAR_MODELS = [
  "toyota", "honda", "axio", "fielder", "prado", "premio", "aqua", "corolla", "allion",
  "vezel", "cross", "bike", "motorbike", "car", "vehicle", "suv", "sedan", "hybrid",
  "gari", "gaari"
];

const OLD_POST_AGE = ["2d", "3d", "4d", "5d", "6d", "1w", "2w", "3w"];

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const randomDelay = (min = 2000, max = 5000) => Math.floor(Math.random() * (max - min + 1)) + min;

function decodeFbEscaped(str) {
  return (str || "")
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, "\\")
    .replace(/\\\//g, "/")
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "\t");
}

function extractPostsFromPayloadHtml(html, groupId, maxPosts = 120) {
  const out = [];
  const seen = new Set();
  if (!html) return out;

  const permalinkRe = /"permalink_url":"(https[:\\\/]+www\.facebook\.com[:\\\/]+groups[:\\\/]+\d+[:\\\/]+posts[:\\\/]+\d+[:\\\/]?)"/g;
  let m;
  while ((m = permalinkRe.exec(html)) !== null && out.length < maxPosts) {
    const permalink = decodeFbEscaped(m[1]);

    const start = Math.max(0, m.index - 7000);
    const end = Math.min(html.length, m.index + 12000);
    const chunk = html.slice(start, end);

    const textMatch =
      chunk.match(/"message":\{"__typename":"TextWithEntities","text":"([^"]{20,5000})"/) ||
      chunk.match(/"comet_sections":\{"message":\{"story":\{"message":\{"text":"([^"]{20,5000})"/) ||
      chunk.match(/"text":"([^"]{20,5000})","delight_ranges":/);
    if (!textMatch) continue;

    const rawText = decodeFbEscaped(textMatch[1]).trim();
    if (!rawText || rawText.length < 20) continue;

    const key = `${permalink}|${rawText.slice(0, 80)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ rawText, rawUrl: permalink });
  }

  return out;
}

function extractPostsFromScriptJson(input, groupId, maxPosts = 120) {
  const results = [];
  const seen = new Set();
  console.log(`[DEBUG] extractPostsFromScriptJson started. Input length: ${typeof input === 'string' ? input.length : 'object'}`);

  const isHumanText = (s) => {
    if (!s || s.length < 20 || s.length > 3000) return false;
    const lowered = s.toLowerCase();
    if (/(checksum|bootloader|normalization\.graphql|__bbox|static\.xx\.fbcdn|encrypted_tracking|require)/.test(lowered)) {
      return false;
    }
    const alpha = (s.match(/[a-zA-Z]/g) || []).length;
    const ratio = alpha / Math.max(1, s.length);
    return ratio > 0.3 && /\s/.test(s);
  };

  const collectTexts = (obj, bag, depth = 0) => {
    if (depth > 12 || obj == null) return;
    if (typeof obj === "string") {
      if (isHumanText(obj)) bag.push(obj);
      return;
    }
    if (Array.isArray(obj)) {
      for (const v of obj) collectTexts(v, bag, depth + 1);
      return;
    }
    if (typeof obj === "object") {
      for (const [k, v] of Object.entries(obj)) {
        if (k === "text" && typeof v === "string" && isHumanText(v)) bag.push(v);
        collectTexts(v, bag, depth + 1);
      }
    }
  };

  const walk = (node, visit, depth = 0) => {
    if (depth > 15 || node == null) return;
    if (Array.isArray(node)) {
      for (const v of node) walk(v, visit, depth + 1);
      return;
    }
    if (typeof node === "object") {
      visit(node);
      for (const v of Object.values(node)) walk(v, visit, depth + 1);
    }
  };

  const processJson = (json) => {
    walk(json, (obj) => {
      if (results.length >= maxPosts) return;
      const permalink = obj?.permalink_url || obj?.url;
      if (typeof permalink !== "string") return;
      // Relaxed check: just check for "/posts/" and the group ID
      if (!permalink.includes(`/posts/`)) return;

      const textBag = [];
      collectTexts(obj, textBag, 0);
      const intentRe = /(need|needed|looking|want|buy|urgent|urgently|required|price|budget|seller|sellers|wanted|require|req|lagbe|chai|kinbo|nibo)/i;
      const carRe = /(toyota|honda|axio|fielder|prado|premio|aqua|corolla|allion|vezel|cross|car|vehicle|suv|sedan|hybrid|bike|gari|gaari)/i;
      const relevantTexts = textBag.filter((text) => intentRe.test(text) && carRe.test(text));
      const rawText = (relevantTexts.length ? relevantTexts : textBag).sort((a, b) => b.length - a.length)[0];
      if (!rawText || !intentRe.test(rawText) || !carRe.test(rawText)) return;

      const normUrl = permalink.split("?")[0];
      const key = `${normUrl}|${rawText.slice(0, 80)}`;
      if (seen.has(key)) return;
      seen.add(key);
      console.log(`[DEBUG] Found post in JSON: ${normUrl} - ${rawText.slice(0, 50)}...`);
      results.push({ rawText: decodeFbEscaped(rawText), rawUrl: decodeFbEscaped(permalink) });
    });
  };

  if (typeof input === "string") {
    const scriptRe = /<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g;
    let m;
    let count = 0;
    while ((m = scriptRe.exec(input)) !== null && results.length < maxPosts) {
      count++;
      try {
        processJson(JSON.parse(m[1]));
      } catch {
        continue;
      }
    }
    console.log(`[DEBUG] Processed ${count} script tags`);
  } else if (typeof input === "object" && input !== null) {
    processJson(input);
  }

  return results;
}

function extractIntentTextsFromScriptJson(input, maxPosts = 60) {
  const results = [];
  const seen = new Set();
  const intentRe = /(need|needed|looking|want|buy|urgent|urgently|required|price|budget|seller|sellers|lagbe|chai|kinbo|nibo)/i;
  const carRe = /(toyota|honda|axio|fielder|prado|premio|aqua|corolla|allion|car|vehicle|suv|sedan|hybrid|gari|gaari)/i;

  const isHumanText = (s) => {
    if (!s || s.length < 20 || s.length > 2200) return false;
    const lowered = s.toLowerCase();
    if (/(checksum|bootloader|normalization\.graphql|__bbox|static\.xx\.fbcdn|encrypted_tracking)/.test(lowered)) return false;
    const alpha = (s.match(/[a-zA-Z]/g) || []).length;
    return alpha / Math.max(1, s.length) > 0.45 && /\s/.test(s);
  };

  const walk = (node, depth = 0) => {
    if (results.length >= maxPosts || depth > 10 || node == null) return;
    if (typeof node === "string") {
      const text = decodeFbEscaped(node).trim();
      if (isHumanText(text) && intentRe.test(text) && carRe.test(text)) {
        const key = text.slice(0, 160);
        if (!seen.has(key)) {
          seen.add(key);
          results.push({ rawText: text, rawUrl: "" });
        }
      }
      return;
    }
    if (Array.isArray(node)) {
      for (const v of node) walk(v, depth + 1);
      return;
    }
    if (typeof node === "object") {
      for (const v of Object.values(node)) walk(v, depth + 1);
    }
  };

  if (typeof input === "string") {
    const scriptRe = /<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g;
    let m;
    while ((m = scriptRe.exec(input)) !== null && results.length < maxPosts) {
      try {
        walk(JSON.parse(m[1]), 0);
      } catch {
        // ignore
      }
    }
  } else if (typeof input === "object" && input !== null) {
    walk(input, 0);
  }

  return results;
}

async function extractPostsFromDOM(page, maxPosts = 30) {
  return await page.evaluate((limit) => {
    const out = [];
    const seen = new Set();
    const candidateSelectors = [
      'div[role="feed"] div[role="article"]',
      'div[role="feed"] div[aria-label*="Post" i]',
      'div[role="feed"] div[aria-label*="post" i]',
      'div[data-testid="post_message"]',
      'div[role="feed"] div[role="article"] div[dir]',
      'div[role="feed"] a[href*="/posts/"]',
      'div[role="feed"] a[href*="permalink"]',
      'div[role="feed"] a[href*="story_fbid"]',
      'div[style*="max-width"] div[dir="auto"]',
      'div[role="main"] div[role="article"]',
    ];

    console.log(`[DEBUG] DOM Extraction started. Articles found: ${document.querySelectorAll('div[role="article"]').length}`);

    for (const sel of candidateSelectors) {
      const els = document.querySelectorAll(sel);
      console.log(`[DEBUG] Selector "${sel}" found ${els.length} elements`);
      for (const el of els) {
        if (out.length >= limit) break;
        
        // Find the closest article or post container to get full text
        const container = el.closest('div[role="article"]') || el.closest('div[role="main"] > div > div > div') || el;
        let rawText = (container.innerText || "").trim();
        if (rawText.length < 25) continue;

        // Try to find a permalink (timestamp is usually the link)
        const linkEl = 
          container.querySelector('a[href*="/posts/"], a[href*="permalink"], a[href*="story_fbid="]') ||
          container.querySelector('span > a[role="link"][target="_blank"]') ||
          container.querySelector('a[aria-label*="time"], a[aria-label*="ago"]');
        let rawUrl = linkEl ? linkEl.href : "";
        
        // Fallback for URL if not found in container
        if (!rawUrl && container.parentElement) {
            const upLink = container.parentElement.querySelector('a[href*="/posts/"]');
            if (upLink) rawUrl = upLink.href;
        }

        if (!rawUrl) {
          const articleLink =
            container.querySelector('a[href*="story_fbid"]') ||
            container.querySelector('a[href*="permalink"]') ||
            container.querySelector('a[href*="/posts/"]');
          rawUrl = articleLink ? articleLink.href : "";
        }

        const key = `${rawUrl.split("?")[0]}|${rawText.slice(0, 90)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        
        out.push({ rawText, rawUrl });
      }
      if (out.length >= limit) break;
    }
    return out;
  }, maxPosts);
}

function isOldPost(text) {
  // Temporarily disabled for testing
  return false;
}

function cleanPostText(text) {
  return (text || "")
    .split("\n")
    .filter((l) => {
      const t = (l || "").trim().toLowerCase();
      return (
        t.length > 0 &&
        ![
          "facebook",
          "like",
          "reply",
          "share",
          "comment",
          "author",
          "admin",
          "most relevant",
          "new activity",
          "write a public comment",
          "send message",
        ].includes(t)
      );
    })
    .join("\n")
    .trim();
}

function hasBuyerIntent(text) {
  const lower = (text || "").toLowerCase();
  if (!lower || lower.length < 20) return false;

  const hasBuyWord = BUY_KEYWORDS.some((k) => lower.includes(k));
  const hasCarWord = CAR_MODELS.some((m) => lower.includes(m));

  const intentPhrases = [
    /\bneed\b\s*(a\s*)?\w{0,20}\s*(car|vehicle)?/i,
    /\bneed\b\s*(a\s*)?.{0,30}\b(to buy|buy|purchase)\b/i,
    /\blooking\s+for\b/i,
    /\bwant\s+to\s+buy\b/i,
    /\bwant\s+to\s+purchase\b/i,
    /\bneed\s+vehicle\b/i,
    /\burgent\b.*\b(buy|purchase|looking)\b/i,
    /\bbuy\b.*\b(vehicle|car)\b/i,
    /\bbudget\b.*\b(car|vehicle)\b/i,
    /\bwanted\b.*\b(car|vehicle|bike|toyota|honda|axio|fielder|corolla)\b/i,
  ];

  const hasIntentPhrase = intentPhrases.some((re) => re.test(lower));
  const buyIntent = hasBuyWord || hasIntentPhrase;

  if (!buyIntent) {
    // console.log(`[SKIP] No buyer intent keywords found: "${text.substring(0, 50)}..."`);
    return false;
  }
  if (!hasCarWord) {
    // console.log(`[SKIP] No car/vehicle keywords found: "${text.substring(0, 50)}..."`);
    return false;
  }

  return true;
}

async function safeGoto(page, url, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.waitForSelector('div[role="feed"], div[role="main"]', { timeout: 20000 });
      await page.waitForTimeout(8000);
      await sleep(randomDelay(5000, 9000));
      return;
    } catch (err) {
      console.log(`Navigation retry ${attempt}/${retries} -> ${url}: ${err.message}`);
      await sleep(7000);
    }
  }
  throw new Error(`Navigation failed after ${retries} retries: ${url}`);
}

async function sendToDjango(rawText, postUrl, groupName) {
  try {
    const res = await fetch(DJANGO_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ raw_text: rawText, post_url: postUrl, group_name: groupName }),
    });

    if (!res.ok) {
      const body = await res.text();
      console.log(`Django error ${res.status}:`, body.substring(0, 300));
      return null;
    }

    const data = await res.json();
    console.log(`Django -> status=${data.status} score=${data.score ?? "n/a"}`);
    return data;
  } catch (err) {
    console.log("Fetch to Django failed:", err.message);
    return null;
  }
}

async function scrapeViaMbasic(page, groupUrl, maxPosts) {
  const gid = getGroupIdFromUrl(groupUrl);
  const mbasicUrl = `https://mbasic.facebook.com/groups/${gid}/?refid=18`;
  console.log(`Trying mbasic fallback: ${mbasicUrl}`);
  await page.goto(mbasicUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep(5000);
  for (let i = 0; i < 5; i++) {
    await page.mouse.wheel(0, 1200);
    await sleep(1200);
  }

  return await page.evaluate((limit) => {
    const ABS = "https://mbasic.facebook.com";
    const out = [];
    const seen = new Set();

    const noiseRe = /(unread|your group now has|help your group grow|invite your friends|see all|new activity|most relevant|notifications?)/i;
    const linkCandidates = Array.from(document.querySelectorAll('a[href]')).filter((a) => {
      const h = (a.getAttribute("href") || "").toLowerCase();
      return (
        h.includes("story.php?story_fbid=") ||
        h.includes("/permalink.php?") ||
        h.includes("/posts/")
      );
    });

    for (const a of linkCandidates) {
      let box = a;
      for (let i = 0; i < 8 && box; i++) {
        const t = (box.innerText || "").trim();
        if (t.length > 25 && t.length < 5000) break;
        box = box.parentElement;
      }

      const rawText = ((box && box.innerText) || "").trim();
      if (!rawText || rawText.length < 25) continue;
      if (noiseRe.test(rawText)) continue;

      const href = a.getAttribute("href") || "";
      const rawUrl = href.startsWith("http") ? href : `${ABS}${href}`;
      const key = `${rawUrl.split("?")[0]}|${rawText.slice(0, 90)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ rawText, rawUrl });
      if (out.length >= limit) break;
    }

    return out;
  }, maxPosts);
}

async function scrapeGroupSearchFallback(page, groupId, maxPosts) {
  const queries = [
    "Toyota Axio 2021",
    "Toyota Fielder 2022",
    "want to buy toyota",
    "need toyota urgent",
    "looking for car",
    "buyer looking for vehicle",
  ];
  const out = [];
  const seen = new Set();

  for (const q of queries) {
    const url = `https://www.facebook.com/groups/${groupId}/search/?q=${encodeURIComponent(q)}`;
    console.log(`Trying group search fallback: ${q}`);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
    await sleep(5000);
    for (let i = 0; i < 6; i++) {
      await page.mouse.wheel(0, 1600);
      await sleep(1200);
    }

    const rows = await page.evaluate((limit) => {
      const ABS = "https://www.facebook.com";
      const results = [];
      const linkNodes = Array.from(document.querySelectorAll('a[href*="/posts/"], a[href*="story_fbid="], a[href*="permalink"]'));
      for (const a of linkNodes) {
        let box = a;
        for (let i = 0; i < 10 && box; i++) {
          const t = (box.innerText || "").trim();
          if (t.length > 30 && t.length < 7000) break;
          box = box.parentElement;
        }
        const rawText = ((box && box.innerText) || "").trim();
        if (!rawText || rawText.length < 25) continue;
        const href = a.getAttribute("href") || "";
        const rawUrl = href.startsWith("http") ? href : `${ABS}${href}`;
        results.push({ rawText, rawUrl });
        if (results.length >= limit) break;
      }
      return results;
    }, Math.max(10, Math.floor(maxPosts / 2)));

    for (const r of rows) {
      const key = `${(r.rawUrl || "").split("?")[0]}|${(r.rawText || "").slice(0, 90)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(r);
      if (out.length >= maxPosts) return out;
    }
  }
  return out;
}

let isRunning = false;

async function runScraper() {
  if (isRunning) return;
  isRunning = true;
  let browser;

  try {
    console.log(`Scraper cycle started ${new Date().toLocaleString()}`);
    browser = await chromium.launch({ headless: HEADLESS, slowMo: 80 });
    const context = await browser.newContext({ storageState: FB_STATE_PATH, viewport: { width: 1400, height: 900 } });
    const page = await context.newPage();

    const capturedData = [];
    page.on('response', async (response) => {
        if (response.url().includes('/api/graphql')) {
            try {
                const body = await response.json().catch(() => null);
                if (body) capturedData.push(body);
            } catch (e) {
                // Ignore parsing errors
            }
        }
    });

    for (const groupUrl of GROUPS) {
      console.log(`Navigating to group: ${groupUrl}`);
      let leadsFound = 0;
      const seenUrls = new Set();
      const groupId = getGroupIdFromUrl(groupUrl);

      await safeGoto(page, groupUrl);

      // Verify feed container existence
      const feedExists = await page.waitForSelector('div[role="feed"], div[role="main"]', { timeout: 20000 }).catch(() => null);
      if (!feedExists) {
          console.log("CRITICAL: Feed container not found. Taking screenshot...");
          await page.screenshot({ path: path.resolve(__dirname, 'feed_error.png') });
      }

      console.log("Scrolling to load more posts...");
      for (let i = 0; i < 30; i++) {
        await page.mouse.wheel(0, 3000 + Math.floor(Math.random() * 2000));
        await sleep(randomDelay(4000, 7000));
      }
      
      const extractedPosts = [];
      
      // 1. Primary Strategy: DOM Extraction
      console.log("Extracting posts from DOM...");
      const domPosts = await extractPostsFromDOM(page, MAX_POSTS).catch(() => []);
      if (domPosts.length) {
          console.log(`Recovered ${domPosts.length} posts via DOM selectors.`);
          extractedPosts.push(...domPosts);
      }

      // 2. Secondary Strategy: Network Interception (GraphQL)
      for (const data of capturedData) {
          extractedPosts.push(...extractPostsFromScriptJson(JSON.stringify(data), groupId, MAX_POSTS * 2));
      }

      console.log(`Total candidates collected: ${extractedPosts.length}`);

      if (!extractedPosts.length) {
        console.log("No post articles extracted. Saving DOM dump for debug.");
        const html = await page.content();
        const fs = require("fs");
        fs.writeFileSync(path.resolve(__dirname, "fb_dom_dump.html"), html);

        // Deep fallback: parse Facebook's embedded GraphQL payload in script JSON.
        const payloadPosts = extractPostsFromPayloadHtml(html, groupId, MAX_POSTS * 4);
        if (payloadPosts.length) {
          console.log(`Recovered ${payloadPosts.length} posts from embedded payload JSON`);
          extractedPosts.push(...payloadPosts);
        } else {
          const scriptJsonPosts = extractPostsFromScriptJson(html, groupId, MAX_POSTS * 4);
          if (scriptJsonPosts.length) {
            console.log(`Recovered ${scriptJsonPosts.length} posts from script JSON parse`);
            extractedPosts.push(...scriptJsonPosts);
          } else {
            console.log("No usable posts found in embedded payload JSON");
          }
        }
        if (!extractedPosts.length) {
          const intentTextPosts = extractIntentTextsFromScriptJson(html, MAX_POSTS * 2);
          if (intentTextPosts.length) {
            console.log(`Recovered ${intentTextPosts.length} buyer-intent texts from script JSON`);
            extractedPosts.push(...intentTextPosts);
          }
        }
        if (!extractedPosts.length) {
          const mbasicPosts = await scrapeViaMbasic(page, groupUrl, MAX_POSTS * 3).catch(() => []);
          if (mbasicPosts.length) {
            console.log(`Recovered ${mbasicPosts.length} posts from mbasic fallback`);
            extractedPosts.push(...mbasicPosts);
          } else {
            console.log("mbasic fallback also found 0 posts");
            const searchPosts = await scrapeGroupSearchFallback(page, groupId, MAX_POSTS * 2).catch(() => []);
            if (searchPosts.length) {
              console.log(`Recovered ${searchPosts.length} posts from group-search fallback`);
              extractedPosts.push(...searchPosts);
            } else {
              console.log("group-search fallback also found 0 posts");
            }
          }
        }
      }

      // Deduplicate results based on URL and text snippet
      const uniquePosts = [];
      const seenKeySet = new Set();
      for (const p of extractedPosts) {
          const key = `${(p.rawUrl || "").split("?")[0]}|${(p.rawText || "").substring(0, 100)}`;
          if (!seenKeySet.has(key)) {
              seenKeySet.add(key);
              uniquePosts.push(p);
          }
      }

      console.log(`Unique candidates to inspect: ${uniquePosts.length}`);

      const inspectCount = Math.min(uniquePosts.length, MAX_POSTS);
      for (let i = 0; i < inspectCount; i++) {
        try {
          const item = uniquePosts[i];
          const rawText = item?.rawText || "";
          const text = cleanPostText(rawText);

          if (!text || text.length < 20) {
            continue;
          }

          console.log(`\n[INSPECT #${i+1}] ${text.substring(0, 120).replace(/\r?\n/g, " ")}...`);

          const hasIntent = hasBuyerIntent(text);
          const isOld = isOldPost(text);

          if (hasIntent && !isOld) {
            console.log(`[MATCH] Post #${i+1} has buyer intent!`);
          } else if (hasIntent && isOld) {
            console.log(`[SKIP] Post #${i+1} has intent but is OLD (${text.substring(0, 50)}...)`);
            continue;
          } else {
            // Detailed diagnostics for skipping
            const lower = text.toLowerCase();
            const hasBuyWord = BUY_KEYWORDS.some((k) => lower.includes(k));
            const hasCarWord = CAR_MODELS.some((m) => lower.includes(m));
            if (!hasBuyWord) console.log(`[SKIP] No buyer keywords found. snippet="${text.substring(0, 60)}"`);
            else if (!hasCarWord) console.log(`[SKIP] No vehicle keywords found. snippet="${text.substring(0, 60)}"`);
            continue;
          }

          let rawHref = item?.rawUrl || "";
          if (!rawHref) {
            rawHref = `${groupUrl}#lead-${Buffer.from(text).toString("base64").slice(0, 16)}`;
            console.log(`[WARN] No direct permalink for post #${i+1}; using group fallback URL`);
          }

          const toAbs = rawHref.startsWith("http") ? rawHref : `https://www.facebook.com${rawHref}`;
          const keepQuery = /story_fbid=|multi_permalinks=|permalink/i.test(toAbs);
          const postUrl = keepQuery ? toAbs : toAbs.split("?")[0];

          if (seenUrls.has(postUrl)) {
              console.log(`[SKIP] Already processed URL: ${postUrl}`);
              continue;
          }
          seenUrls.add(postUrl);

          leadsFound += 1;
          console.log(`Lead #${leadsFound}: ${text.substring(0, 100).replace(/\r?\n/g, " ")}...`);
          console.log(`URL: ${postUrl}`);

          await sendToDjango(text, postUrl, groupUrl);
          await sleep(randomDelay(5000, 10000));
        } catch (err) {
          console.log(`Post parse error at index ${i}:`, err.message);
        }
      }

      console.log(`Group done: ${leadsFound} leads sent from ${groupUrl}`);
    }
  } catch (err) {
    console.log("Global scraper error:", err.message);
  } finally {
    if (browser) await browser.close();
    isRunning = false;
    console.log(`Scraper cycle complete ${new Date().toLocaleString()}`);
  }
}

if (require.main === module) {
  // cron.schedule(CRON_SCHEDULE, runScraper);
  runScraper();
}

module.exports = {
  hasBuyerIntent,
  cleanPostText,
  extractPostsFromPayloadHtml,
  extractPostsFromScriptJson,
  extractIntentTextsFromScriptJson,
  runScraper,
};
