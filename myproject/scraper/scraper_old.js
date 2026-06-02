// ✅ FINAL PRODUCTION scraper.js
const cron = require("node-cron");
const { chromium } = require("playwright");
const fetch = require("node-fetch");
const path = require("path");

const FB_STATE_PATH = path.resolve(__dirname, "fb_state.json");
const DJANGO_API = "http://127.0.0.1:8000/api/prospects/api/ingest/";

const GROUPS = [
    "https://www.facebook.com/groups/1441695504068168/",
    "https://www.facebook.com/groups/1956028118371695/"
];

let isRunning = false;

/* ================================
   HELPERS
================================ */
function randomDelay(min = 2000, max = 5000) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function safeGoto(page, url, retries = 3) {
    for (let i = 1; i <= retries; i++) {
        try {
            await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
            await sleep(randomDelay(5000, 10000)); 
            return;
        } catch (err) {
            console.log(`⚠️ Navigation retry ${i}/${retries} for ${url}`);
            await sleep(7000);
        }
    }
    throw new Error(`Failed navigation after ${retries} retries: ${url}`);
}

function isRelevantLead(text) {
    if (!text) return false;
    const lower = text.toLowerCase();
    // Keywords indicating intent to buy or urgent need
    const keywords = ["need", "looking", "want", "buy", "urgent", "required", "price", "budget", "koto", "dorkar"];
    // Specific models to trigger high relevance
    const models = ["toyota", "axio", "prado", "premio", "aqua", "fielder", "cross"];
    
    const hasKeyword = keywords.some(k => lower.includes(k));
    const hasModel = models.some(m => lower.includes(m));
    
    return (hasKeyword || hasModel) && text.length > 20;
}

function isOldPost(text) {
    // Filters out posts older than 1 day to ensure fresh leads
    const oldIndicators = ["2d", "3d", "4d", "5d", "1w", "2w"];
    return oldIndicators.some(ind => text.includes(ind));
}

/* ================================
   MAIN SCRAPER
================================ */
async function runScraper() {
    if (isRunning) {
        console.log("⏳ Scraper already running, skipping this cycle.");
        return;
    }
    isRunning = true;
    let browser;

    try {
        console.log("🚀 SCRAPER STARTED");
        // slowMo: 150 makes actions look more human to FB detection
        browser = await chromium.launch({ headless: false, slowMo: 150 });
        const context = await browser.newContext({
            storageState: FB_STATE_PATH,
            viewport: { width: 1400, height: 900 }
        });
        const page = await context.newPage();

        const shuffledGroups = [...GROUPS].sort(() => Math.random() - 0.5);

        for (const group of shuffledGroups) {
            console.log(`📂 Opening group: ${group}`);
            try {
                await safeGoto(page, group);

                // Human-like scrolling to trigger lazy-loading of posts
                for (let i = 0; i < 4; i++) {
                    await page.mouse.wheel(0, 1200 + Math.random() * 1000);
                    await sleep(randomDelay(2000, 4000));
                }

                const posts = await page.$$('div[role="feed"] > div, div[data-ad-preview="message"]');
                console.log(`📦 Analyzing ${Math.min(posts.length, 25)} posts in ${group}`);

                for (let i = 0; i < Math.min(posts.length, 25); i++) {
                    try {
                        const post = posts[i];
                        if (!post) continue;

                        
                        const text = await post.innerText();

                        // 1. Basic Junk Filter
                        if (!text || text.length < 25 || (text.includes("Facebook") && text.length < 100)) continue;

                        // 2. Freshness Filter
                        if (isOldPost(text)) continue;

                        // 3. Relevance/Car Filter
                        if (!isRelevantLead(text)) continue;

                        // 4. Extract and Clean URL
                        const linkElement = await post.$('a[href*="/posts/"], a[href*="permalink"]');
                        if (!linkElement) continue;

                        let rawUrl = await linkElement.getAttribute("href");
                        if (!rawUrl) continue;
                        const postUrl = rawUrl.split('?')[0]; // Remove tracking parameters

                        console.log(`🔥 Lead Found: "${text.substring(0, 50).replace(/\n/g, ' ')}..."`);

                        // 5. Send to Django
                        const res = await fetch(DJANGO_API, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ 
                                raw_text: text, 
                                post_url: postUrl, 
                                group_name: group 
                            })
                        });

                        const data = await res.json();
                        console.log("📨 Django Response:", data.status || data);

                        // Large delay between processing individual leads to avoid rate limits
                        await sleep(randomDelay(10000, 18000)); 
                        
                        /*
                        // 1. Get the actual post content
                        let rawText = await post.innerText();

                        // 2. Clean UI Noise (Remove "Facebook", "Like", "Reply", "Author", etc.)
                        // This makes the AI's job easier and the WhatsApp message cleaner
                        let cleanedText = rawText
                            .replace(/Facebook/g, '')
                            .replace(/Like|Reply|Share|Author|Admin|·|Comment as/g, '')
                            .replace(/\n\s*\n/g, '\n') // Remove empty lines
                            .trim();

                        if (cleanedText.length < 5) continue; // Skip empty/garbage posts

                        const link = await post.$('a[href*="/posts/"]');
                        if (!link) continue;

                        let postUrl = await link.getAttribute("href");
                        if (!postUrl) continue;

                        // 3. Send to Django
                        const res = await fetch(DJANGO_API, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ raw_text: text, post_url: postUrl, group_name: group })
                        });

                        // ADD THIS TEMPORARY DEBUG LOG
                        if (!res.ok) {
                            const errorBody = await res.text();
                            console.log("❌ Server Error Content:", errorBody.substring(0, 500)); 
                            // This will show you if it's a 404 or a 500 error
                        }

                        const data = await res.json();
                        console.log(`📨 [${group}] Response:`, data.status);

                        await sleep(randomDelay(8000, 15000));
                        */

                    } catch (postErr) {
                        console.log("⚠️ Failed to parse post item:", postErr.message);
                    }
                }
            } catch (groupErr) {
                console.log(`❌ Error processing group ${group}:`, groupErr.message);
            }
        }
    } catch (err) {
        console.log("❌ GLOBAL SCRAPER ERROR:", err);
    } finally {
        if (browser) await browser.close();
        isRunning = false;
        console.log("✅ SCRAPER CYCLE COMPLETE");
    }
}

// Schedule to run every 15 minutes
cron.schedule("*/15 * * * *", runScraper);

// Initial run
runScraper();







/*
const cron = require("node-cron");
const { chromium } = require("playwright");
const fetch = require("node-fetch");
const path = require("path");

const FB_STATE_PATH = path.resolve(__dirname, "fb_state.json");
const DJANGO_API = "http://127.0.0.1:8000/api/prospects/api/ingest/";

const GROUPS = [
    "https://www.facebook.com/groups/1441695504068168/",
    "https://www.facebook.com/groups/1956028118371695/"
];

let isRunning = false;


function randomDelay(min = 2000, max = 5000) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function safeGoto(page, url, retries = 3) {
    for (let i = 1; i <= retries; i++) {
        try {
            await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
            await sleep(randomDelay(5000, 10000)); 
            return;
        } catch (err) {
            console.log(`⚠️ Navigation retry ${i}/${retries}`);
            await sleep(7000);
        }
    }
    throw new Error(`Failed navigation: ${url}`);
}

// 📁 scraper.js (Update these sections)

function isRelevantLead(text) {
    if (!text) return false;
    const lower = text.toLowerCase();
    // Added more local and urgent keywords
    const keywords = ["need", "looking", "want", "buy", "urgent", "required", "price", "budget", "koto", "dorkar"];
    const models = ["toyota", "axio", "prado", "premio", "aqua", "f Premio"];
    return keywords.some(k => lower.includes(k)) || models.some(m => lower.includes(m));
}



function isOldPost(text) {
    const oldIndicators = ["4d", "3d", "2d", "5d", "1w"];
    return oldIndicators.some(ind => text.includes(ind));
}


async function runScraper() {
    if (isRunning) {
        console.log("⏳ Scraper already running");
        return;
    }
    isRunning = true;
    let browser;

    try {
        console.log("🚀 SCRAPER STARTED");
        browser = await chromium.launch({ headless: false, slowMo: 150 });
        const context = await browser.newContext({
            storageState: FB_STATE_PATH,
            viewport: { width: 1400, height: 900 }
        });
        const page = await context.newPage();

        const shuffledGroups = [...GROUPS].sort(() => Math.random() - 0.5);

        for (const group of shuffledGroups) {
            console.log(`📂 Opening group: ${group}`);
            await safeGoto(page, group);

            // Human-like scrolling
            for (let i = 0; i < 4; i++) {
                await page.mouse.wheel(0, 1000 + Math.random() * 1500);
                await sleep(randomDelay(2000, 4000));
            }

            const initialPosts = await page.$$('div[role="feed"] > div');
            console.log(`📦 Found ${initialPosts.length} posts`);

            // Inside runScraper loop:
            for (let i = 0; i < Math.min(initialPosts.length, 25); i++) { // Increased to 25 posts
                try {
                    const postsFresh = await page.$$('div[role="feed"] > div, div[data-ad-preview="message"]');
                    const post = postsFresh[i];
                    if (!post) continue;

                    // ... existing code ...
                    // Inside scraper.js loop
                    // 📁 scraper.js
                    // ... inside the loop where it gets 'text'
                    let text = await post.innerText();

                    // NEW: Filter out junk/Facebook UI text
                    if (text.includes("Facebook") && text.length < 100) continue; 

                    // NEW: Only process if it looks like a car post
                    const carKeywords = ["buy", "need", "looking", "urgent", "toyota", "fielder", "cross", "price"];
                    const isRelevant = carKeywords.some(kw => text.toLowerCase().includes(kw));

                    if (!isRelevant) {
                        continue; // Skip the post if it doesn't have car keywords
                    }

                    console.log("🔥 Valid Lead Found:", text.substring(0, 50));
                    // ... rest of your fetch code

                    // Skip posts that don't have buying keywords
                    // const keywords = ["buy", "looking", "need", "urgent", "fielder", "price", "reconditioned"];
                    // const hasKeyword = keywords.some(k => text.toLowerCase().includes(k));

                    // if (!hasKeyword || text.length < 20) {
                    //     continue; 
                    // }

                    // Add this check:
                    if (!text.includes("buy") && !text.includes("looking") && !text.includes("urgent") && !text.includes("need")) {
                        // This skips posts that are just ads or UI noise
                        continue; 
                    }
                    
                    // Better logging to see why it skips
                    if (!text || text.length < 15) continue;
                    
                    if (!isRelevantLead(text)) {
                        // console.log("⏭️ Non-lead post skipped");
                        continue;
                    }

                    const link = await post.$('a[href*="/posts/"], a[href*="permalink"]');
                    if (!link) continue;
                    let postUrl = await link.getAttribute("href");
                    postUrl = postUrl.split('?')[0]; // Clean URL here too

                    console.log(`🔥 Lead Found: ${text.substring(0, 50)}...`);
                    // ... rest of the fetch code ...

                    console.log("🔥 Lead Found:", text.substring(0, 100));

                    const res = await fetch(DJANGO_API, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ raw_text: text, post_url: postUrl, group_name: group })
                    });
                    const data = await res.json();
                    console.log("📨 Django Response:", data);

                    await sleep(randomDelay(10000, 20000)); // Gap between processing leads
                } catch (err) {
                    console.log("❌ Post parse failed:", err.message);
                }
            }
        }
    } catch (err) {
        console.log("❌ SCRAPER ERROR:", err);
    } finally {
        if (browser) await browser.close();
        isRunning = false;
        console.log("✅ SCRAPER DONE");
    }
}

cron.schedule("*/ /*15 * * * *", runScraper);
runScraper();
*/






/*
// scraper.js
const cron = require("node-cron");
const { chromium } = require("playwright");
const fetch = require("node-fetch");
const path = require("path");

// const FB_STATE_PATH = path.resolve(__dirname, "../backend/fb_state.json");
const FB_STATE_PATH = path.resolve(__dirname, "fb_state.json");

const DJANGO_API =
    "http://127.0.0.1:8000/api/prospects/api/ingest/";

const GROUPS = [
    "https://www.facebook.com/groups/1441695504068168/",
    "https://www.facebook.com/groups/1956028118371695/"
];

let isRunning = false;


function randomDelay(min = 2000, max = 5000) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// scraper.js (Update these values)

async function safeGoto(page, url, retries = 3) {
    for (let i = 1; i <= retries; i++) {
        try {
            await page.goto(url, {
                waitUntil: "domcontentloaded",
                timeout: 60000 // Increased timeout
            });

            // Increased delay to look more human
            await sleep(randomDelay(5000, 10000)); 
            return;
        } catch (err) {
            console.log(`⚠️ Navigation retry ${i}/${retries}`);
            await sleep(7000);
        }
    }
    throw new Error(`Failed navigation: ${url}`);
}

// Inside runScraper function:
browser = await chromium.launch({
    headless: false,
    slowMo: 150 // Increased from 80 to 150
});

function isRelevantLead(text) {
    const lower = text.toLowerCase();
    const keywords = [
        "need", "looking", "want", "buy", "purchase", 
        "urgent", "required", "price", "budget", "koto" // Added local context keywords
    ];
    // Add car models directly to the check for high priority
    const models = ["toyota", "cross", "aqua", "premio", "axio"];
    
    return keywords.some(k => lower.includes(k)) || models.some(m => lower.includes(m));
}

function isOldPost(text) {
    return (
        text.includes("4d") ||
        text.includes("3d") ||
        text.includes("2d")
    );
}



async function runScraper() {

    if (isRunning) {
        console.log("⏳ Scraper already running");
        return;
    }

    isRunning = true;

    let browser;

    try {

        console.log("🚀 SCRAPER STARTED");

        browser = await chromium.launch({
            headless: false,
            slowMo: 80
        });

        const context = await browser.newContext({
            storageState: FB_STATE_PATH,
            viewport: {
                width: 1400,
                height: 900
            }
        });

        const page = await context.newPage();

        const shuffledGroups =
            [...GROUPS].sort(() => Math.random() - 0.5);

        for (const group of shuffledGroups) {

            console.log(`📂 Opening group: ${group}`);

            await safeGoto(page, group);

            
            for (let i = 0; i < 4; i++) {
                await page.mouse.wheel(
                    0,
                    1000 + Math.random() * 1500
                );

                await sleep(randomDelay(1500, 3000));
            }

            const initialPosts =
                await page.$$('div[role="feed"] > div');

            console.log(`📦 Found ${initialPosts.length} posts`);

            
            for (
                let i = 0;
                i < Math.min(initialPosts.length, 15);
                i++
            ) {

                try {

                    const postsFresh =
                        await page.$$('div[role="feed"] > div');

                    const post = postsFresh[i];

                    if (!post) continue;

                    const text =
                        await post.innerText();

                    if (!text || text.length < 20) continue;

                    if (isOldPost(text)) continue;

                    if (!isRelevantLead(text)) continue;

                    const link =
                        await post.$('a[href*="/posts/"]');

                    if (!link) continue;

                    const postUrl =
                        await link.getAttribute("href");

                    if (!postUrl) continue;

                    console.log("🔥 Lead Found:");
                    console.log(text.substring(0, 250));

                    const res = await fetch(DJANGO_API, {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            raw_text: text,
                            post_url: postUrl,
                            group_name: group
                        })
                    });

                    const data = await res.json();

                    console.log("📨 Django Response:", data);

                    await sleep(randomDelay(8000, 15000));

                } catch (err) {

                    console.log("❌ Post parse failed:", err.message);
                }
            }
        }

    } catch (err) {

        console.log("❌ SCRAPER ERROR:", err);

    } finally {

        if (browser) {
            await browser.close();
        }

        isRunning = false;

        console.log("✅ SCRAPER DONE");
    }
}



cron.schedule("*/15 /* * * * * */ //", runScraper);

//runScraper();

