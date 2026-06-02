const cron = require("node-cron");
const { chromium } = require("playwright");
const fetch = require("node-fetch");
const path = require("path");

// ── CONFIG ─────────────────────────────────────────────────────────────────────
const FB_STATE_PATH = path.resolve(__dirname, "fb_state.json");
const DJANGO_API = "http://127.0.0.1:8000/api/prospects/ingest/";
const MAX_POSTS = 25;
const CRON_SCHEDULE = "*/30 * * * *";

const GROUPS = ["https://www.facebook.com/groups/1494416699026734/" ];

// ── KEYWORDS ──────────────────────────────────────────────────────────────────
const BUY_KEYWORDS = [
  "need","looking","want","buy","urgent","required",
  "price","budget","purchase","searching",
  "need car","need vehicle","buy car","buy vehicle",
  "want car","want vehicle","looking for car",
  "dorkar","lagbe","chai","kinbo","nibo"
];

const CAR_MODELS = [
  "toyota","honda","axio","prado","premio","aqua",
  "fielder","cross","corolla","allion","vezel",
  "car","vehicle","suv","sedan","hybrid",
  "gaari","gari",
];

const OLD_POST_AGE = ["2d","3d","4d","5d","6d","1w","2w","3w"];

// ── HELPERS ───────────────────────────────────────────────────────────────────
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
function randomDelay(min = 2000, max = 5000) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function isRelevantLead(text) {
  if (!text || text.length < 20) return false;

  const lower = text.toLowerCase();

  // Buyer intent should require BOTH:
  //  1) a buyer-style signal (need/want/buy/urgent/budget/price etc.)
  //  2) a vehicle/model context (model keyword OR vehicle synonym)
  const hasBuySignal = BUY_KEYWORDS.some((k) => lower.includes(k));
  const hasCarModel = CAR_MODELS.some((m) => lower.includes(m));

  // Phrase-level patterns reduce false positives like "price" mentioned by sellers.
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
  ];

  const hasIntentPhrase = intentPhrases.some((re) => re.test(lower));

  const buyIntent = hasBuySignal || hasIntentPhrase;

  if (!buyIntent && !hasCarModel) {
    console.log(`🔍 DEBUG: Skipping post - No buyer/car keywords found. Snippet: "${text.substring(0, 50)}..."`);
  }

  // strict match: buyer-style + vehicle context
  return buyIntent && hasCarModel;
}

function isOldPost(text) {
  if (!text) return false;
  // spacing varies on FB: "5d" vs "5 d" etc.
  return OLD_POST_AGE.some((indicator) => {
    const escaped = indicator.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`\\b${escaped}\\b`);
    return re.test(text);
  });
}

function cleanPostText(text) {
  return (text || "")
    .split("\n")
    .filter((l) => {
      const t = (l || "").trim().toLowerCase();
      return t.length > 0 && !["facebook","like","reply","share","comment","author","admin"].includes(t);
    })
    .join("\n")
    .trim();
}

async function safeGoto(page, url, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.waitForSelector('div[data-testid="post_message"], div[role="feed"]', { timeout: 20000 });
      await sleep(randomDelay(5000, 9000));
      return;
    } catch (err) {
      console.log(`⚠️  Navigation retry ${attempt}/${retries} → ${url}: ${err.message}`);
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
      console.log(`❌ Django error ${res.status}:`, body.substring(0, 300));
      return null;
    }

    const data = await res.json();
    const icon = data.status === "lead_captured" ? "✅" : data.status === "duplicate_skipped" ? "♻️" : "⏭️";
    console.log(`${icon} Django → status=${data.status} score=${data.score ?? "n/a"} temp=${data.temperature ?? "n/a"}`);
    return data;
  } catch (err) {
    console.log("❌ Fetch to Django failed:", err.message);
    return null;
  }
}

// ── MAIN ───────────────────────────────────────────────────────────────────────
let isRunning = false;

async function runScraper() {
  if (isRunning) {
    console.log("⏳ Previous cycle still running — skipping.");
    return;
  }
  isRunning = true;
  let browser;

  try {
    console.log(`\n${"─".repeat(60)}`);
    console.log(`🚀 SCRAPER CYCLE STARTED  ${new Date().toLocaleString()}`);

    browser = await chromium.launch({ headless: false, slowMo: 150 });
    const context = await browser.newContext({ storageState: FB_STATE_PATH, viewport: { width: 1400, height: 900 } });
    const page = await context.newPage();

    const shuffled = [...GROUPS].sort(() => Math.random() - 0.5);

    for (const groupUrl of shuffled) {
      console.log(`\n📂 Group: ${groupUrl}`);
      let leadsFound = 0;

      try {
        await safeGoto(page, groupUrl);

        for (let i = 0; i < 5; i++) {
          await page.mouse.wheel(0, 900 + Math.random() * 900);
          await sleep(randomDelay(1800, 3500));
        }

        // Note: don't select the post content node itself (div[data-testid="post_message"]) only;
        // on many FB layouts this yields the UI header/sorting text.
        const candidateSelectors = [
          'div[role="feed"] div[role="article"]',
          'div[role="feed"] div[role="article"] div[dir]',
          'div[role="feed"] div[aria-label*="Post" i]',
          'div[role="feed"] a[href*="/posts/"]',
          'div[role="feed"] a[href*="permalink"]',
        ];


        const posts = [];
        const seenKeys = new Set();

        for (const sel of candidateSelectors) {
          const els = await page.$$(sel);
          for (const el of els) {
            const key = await el
              .evaluate((n) => {
                if (!n) return null;
                const id = n.getAttribute?.("id");
                const dt = n.getAttribute?.("data-testid");
                const cls = n.className ? String(n.className).slice(0, 50) : "";
                return `${n.tagName}|${id ?? ""}|${dt ?? ""}|${cls}`;
              })
              .catch(() => null);

            const k = key ?? Symbol().toString();
            if (seenKeys.has(k)) continue;
            seenKeys.add(k);
            posts.push(el);
            if (posts.length >= MAX_POSTS) break;
          }
          if (posts.length >= MAX_POSTS) break;
        }

        const limit = Math.min(posts.length, MAX_POSTS);
        console.log(`📦 Inspecting ${limit} of ${posts.length} candidate post elements`);

        async function extractLikelyPostText(handle) {
          const raw = await handle.innerText().catch(() => "");
          if (raw && raw.trim().length >= 15) return raw;
          return await handle
            .evaluate((n) => {
              const art = n?.closest?.('div[role="article"], div[role="feed"]');
              return art ? art.innerText : n?.innerText ?? "";
            })
            .catch(() => "");
        }

        async function extractPostUrl(handle) {
          const linkEl = await handle
            .$('a[href*="/posts/"], a[href*="permalink"], a[href*="?story_fbid"]')
            .catch(() => null);
          if (!linkEl) return null;
          const rawHref = await linkEl.getAttribute("href").catch(() => null);
          if (!rawHref) return null;
          return rawHref.startsWith("http") ? rawHref.split("?")[0] : `https://www.facebook.com${rawHref.split("?")[0]}`;
        }

        let skippedTooShort = 0,
          skippedOld = 0,
          skippedNoKeyword = 0,
          skippedNoUrl = 0;

        for (let i = 0; i < limit; i++) {
          try {
            const post = posts[i];
            if (!post) continue;

            const rawText = await extractLikelyPostText(post);
            console.log(`🧾 DEBUG: Candidate ${i} raw text snippet: "${(rawText || "").substring(0, 120).replace(/\r?\n/g, " ")}..."`);

            const text = cleanPostText(rawText);

            if (!text || text.length < 20) {
              skippedTooShort++;
              console.log(`⏭️ skip too-short (${text?.length ?? 0} chars)`);
              continue;
            }
            if (isOldPost(text)) {
              skippedOld++;
              console.log(`⏭️ skip old post. snippet: "${text.substring(0, 60).replace(/\r?\n/g, " ")}"`);
              continue;
            }
            if (!isRelevantLead(text)) {
              skippedNoKeyword++;
              console.log(`⏭️ skip no-keyword/model. snippet: "${text.substring(0, 60).replace(/\r?\n/g, " ")}"`);
              continue;
            }

            const postUrl = await extractPostUrl(post);
            if (!postUrl) {
              skippedNoUrl++;
              console.log(`⏭️ skip no-url. snippet: "${text.substring(0, 60).replace(/\r?\n/g, " ")}"`);
              continue;
            }

            leadsFound++;
            console.log(`🔎 Lead #${leadsFound} → "${text.substring(0, 90).replace(/\r?\n/g, " ")}…" url=${postUrl}`);

            await sendToDjango(text, postUrl, groupUrl);
            await sleep(randomDelay(10000, 18000));
          } catch (postErr) {
            console.log("⚠️  Post parse error:", postErr.message);
          }
        }

        console.log(`📊 Group summary: ${leadsFound} leads sent | skipped: ${skippedTooShort} short, ${skippedOld} old, ${skippedNoKeyword} no-keyword, ${skippedNoUrl} no-url`);
      } catch (groupErr) {
        console.log(`❌ Group error [${groupUrl}]:`, groupErr.message);
      }
    }
  } catch (globalErr) {
    console.log("❌ GLOBAL ERROR:", globalErr);
  } finally {
    if (browser) await browser.close();
    isRunning = false;
    console.log(`\n✅ SCRAPER CYCLE COMPLETE  ${new Date().toLocaleString()}`);
  }
}

cron.schedule(CRON_SCHEDULE, runScraper);
runScraper();

