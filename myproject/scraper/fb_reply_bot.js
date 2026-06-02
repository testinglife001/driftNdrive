// ✅ FINAL PRODUCTION fb_reply_bot.js
// ✅ UPDATED fb_reply_bot.js
const cron = require("node-cron");
const { chromium } = require("playwright");
const fetch = require("node-fetch");
const path = require("path");

const FB_STATE_PATH = path.resolve(__dirname, "fb_state.json");
const DJANGO_QUEUE_API = "http://127.0.0.1:8000/api/prospects/auto-reply-queue/";
const DJANGO_MARK_SENT_API = "http://127.0.0.1:8000/api/prospects/mark-reply-sent/";

let isBotRunning = false;

async function runReplyBot() {
    if (isBotRunning) return;
    isBotRunning = true;
    let browser;

    try {
        console.log("🚀 Checking for pending replies...");
        const res = await fetch(DJANGO_QUEUE_API);
        const replies = await res.json();

        if (!replies || !replies.length) {
            console.log("📭 Queue is empty.");
            isBotRunning = false;
            return;
        }

        browser = await chromium.launch({ headless: true, slowMo: 100 });
        const context = await browser.newContext({ storageState: FB_STATE_PATH });
        const page = await context.newPage();

        for (const item of replies) {
            try {
                console.log(`📂 Processing: ${item.post_url}`);
                // CHANGED: Use 'domcontentloaded' to avoid 60s timeouts
                await page.goto(item.post_url, { waitUntil: "domcontentloaded", timeout: 45000 });
                await page.waitForTimeout(8000); // Give the UI time to render

                // Try to find the comment box
                let commentBox = page.locator('div[contenteditable="true"][role="textbox"], [aria-label="Write a comment"]').first();
                
                if (!(await commentBox.isVisible())) {
                    const commentBtn = page.locator('div[aria-label="Write a comment"], div[role="button"][aria-label="Comment"]').first();
                    if (await commentBtn.count() > 0) {
                        await commentBtn.click({ force: true });
                        await page.waitForTimeout(3000);
                    }
                }

                commentBox = page.locator('div[contenteditable="true"][role="textbox"]').first();

                if (await commentBox.count() > 0) {
                    await commentBox.click();
                    await page.keyboard.type(item.message, { delay: 100 });
                    await page.waitForTimeout(1000);
                    await page.keyboard.press("Enter");
                    
                    console.log("✅ Comment posted!");

                    await fetch(DJANGO_MARK_SENT_API, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ id: item.id })
                    });
                } else {
                    console.log("❌ UI Blocked: Comment box not found.");
                }
                
                await page.waitForTimeout(10000); 

            } catch (err) {
                console.log(`❌ Error: ${err.message}`);
            }
        }
    } catch (err) {
        console.log("❌ Fatal Error:", err);
    } finally {
        if (browser) await browser.close();
        isBotRunning = false;
    }
}

cron.schedule("*/10 * * * *", runReplyBot);
runReplyBot();






/*
const cron = require("node-cron");
const { chromium } = require("playwright");
const fetch = require("node-fetch");
const path = require("path");

const FB_STATE_PATH = path.resolve(__dirname, "fb_state.json");
const DJANGO_QUEUE_API = "http://127.0.0.1:8000/api/prospects/api/auto-reply-queue/";
const DJANGO_MARK_SENT_API = "http://127.0.0.1:8000/api/prospects/api/mark-reply-sent/";

let isRunning = false;



// fb_reply_bot.js (Robust Loop Logic)

async function runReplyBot() {
    if (isRunning) return;
    isRunning = true;
    let browser;

    try {
        console.log("🚀 FB Reply Bot Started");
        const res = await fetch(DJANGO_QUEUE_API);
        const replies = await res.json();

        if (!replies || !replies.length) {
            console.log("📭 No pending replies");
            isRunning = false;
            return;
        }

        browser = await chromium.launch({ headless: false, slowMo: 150 });
        const context = await browser.newContext({ storageState: FB_STATE_PATH });
        const page = await context.newPage();

        for (const item of replies) {
            try {
                console.log("📂 Opening:", item.post_url);
                await page.goto(item.post_url, { waitUntil: "networkidle", timeout: 60000 });
                await page.waitForTimeout(6000);

                // Check for existing textbox first
                let commentBox = page.locator('div[contenteditable="true"][role="textbox"], [aria-label="Write a comment"]').first();
                
                // If not visible, click the "Comment" button to reveal it
                if (!(await commentBox.isVisible())) {
                    console.log("🔍 Box hidden, clicking 'Comment' button...");
                    const commentBtn = page.locator('div[aria-label="Write a comment"], div[role="button"][aria-label="Comment"], div[role="button"]:has-text("Comment")').first();
                    if (await commentBtn.count() > 0) {
                        await commentBtn.click({ force: true });
                        await page.waitForTimeout(3000);
                    }
                }

                // Re-verify the box is there
                commentBox = page.locator('div[contenteditable="true"][role="textbox"]').first();

                if (await commentBox.count() > 0) {
                    await commentBox.focus();
                    await commentBox.click();
                    await page.keyboard.type(item.message, { delay: 100 });
                    await page.waitForTimeout(1500);
                    await page.keyboard.press("Enter");
                    
                    console.log("✅ Reply posted successfully");

                    await fetch(DJANGO_MARK_SENT_API, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ id: item.id })
                    });
                    console.log("✅ Marked as sent in Database");
                } else {
                    console.log("❌ Failed to trigger comment box for this layout.");
                }
                
                await page.waitForTimeout(randomDelay(5000, 8000));

            } catch (err) {
                console.log(`❌ Error on ${item.post_url}:`, err.message);
            }
        }
    } catch (err) {
        console.log("❌ Fatal Error:", err);
    } finally {
        if (browser) await browser.close();
        isRunning = false;
        console.log("🏁 Reply Bot Cycle Done");
    }
}
*/



/*
async function runReplyBot() {
    if (isRunning) return;
    isRunning = true;
    let browser;

    try {
        console.log("🚀 FB Reply Bot Started");
        const res = await fetch(DJANGO_QUEUE_API);
        const replies = await res.json();

        if (!replies || !replies.length) {
            console.log("📭 No pending replies");
            isRunning = false;
            return;
        }

        browser = await chromium.launch({ headless: false, slowMo: 100 });
        const context = await browser.newContext({ storageState: FB_STATE_PATH });
        const page = await context.newPage();

        for (const item of replies) {
            try {
                console.log("📂 Opening:", item.post_url);
                await page.goto(item.post_url, { waitUntil: "domcontentloaded", timeout: 45000 });
                await page.waitForTimeout(5000);

                // 1. Locate and click the standard Comment button
                // const commentBtn = page.locator('div[role="button"][tabindex="0"]:has-text("Comment"), [aria-label*="Comment"]').first();
                // Change this line:
                // const commentBtn = page.locator('div[role="button"]:has-text("Comment")').first();

                // To this (more specific to the action button):
                const commentBtn = page.locator('div[aria-label="Write a comment"], div[role="button"][aria-label="Comment"]').first();
                if (await commentBtn.count() > 0) {
                    await commentBtn.click({ force: true });
                    await page.waitForTimeout(2000);
                }

                // 2. Locate the actual input field instead of blind tabbing
                const commentBox = page.locator('div[contenteditable="true"][role="textbox"]').first();
                
                if (await commentBox.count() === 0) {
                    console.log("❌ Could not find comment input box");
                    continue;
                }

                await commentBox.focus();
                await page.keyboard.type(item.message, { delay: 60 });
                await page.waitForTimeout(1000);
                
                // 3. Post the comment
                await page.keyboard.press("Enter");
                console.log("✅ Reply posted");

                // 4. Mark as sent in Django
                await fetch(DJANGO_MARK_SENT_API, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ id: item.id })
                });

                console.log("✅ Marked as sent in Database");
                await page.waitForTimeout(5000);

            } catch (err) {
                console.log(`❌ Reply failed for ${item.post_url}:`, err.message);
            }
        }
    } catch (err) {
        console.log("❌ Fatal Error:", err);
    } finally {
        if (browser) await browser.close();
        isRunning = false;
        console.log("🏁 Reply Bot Cycle Done");
    }
}

 cron . schedule("*/10  /* * * * */ //, runReplyBot);
//runReplyBot();






