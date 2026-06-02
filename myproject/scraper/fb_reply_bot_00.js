
const cron = require("node-cron");
const { chromium } = require("playwright");
const fetch = require("node-fetch");
const path = require("path");

const FB_STATE_PATH =
    path.resolve(__dirname, "../backend/fb_state.json");

const DJANGO_QUEUE_API =
    "http://127.0.0.1:8000/api/prospects/api/auto-reply-queue/";

const DJANGO_MARK_SENT_API =
    "http://127.0.0.1:8000/api/prospects/api/mark-reply-sent/";

let isRunning = false;




async function runReplyBot() {

    if (isRunning) return;

    isRunning = true;

    let browser;

    try {

        console.log("🚀 FB Reply Bot Started");

        const res = await fetch(DJANGO_QUEUE_API);

        const rawText = await res.text();

        console.log("QUEUE RAW RESPONSE:", rawText);

        const replies = JSON.parse(rawText);

        if (!replies.length) {

            console.log("📭 No pending replies");

            return;
        }

        browser = await chromium.launch({
            headless: false,
            slowMo: 150
        });

        const context = await browser.newContext({
            storageState: FB_STATE_PATH
        });

        const page = await context.newPage();


        for (const item of replies) {

            try {

                console.log("📂 Opening:", item.post_url);

                await page.goto(item.post_url, {
                    waitUntil: "networkidle",
                    timeout: 60000
                });

                await page.waitForTimeout(8000);


                
                const commentBtn = page.locator(
                    '[aria-label*="Comment"], span:text("Comment")'
                ).first();


                if (await commentBtn.count() === 0) {

                    console.log("❌ No comment button found");

                    continue;
                }


                await commentBtn.click({
                    force: true
                });

                console.log("✅ Comment clicked");


                await page.waitForTimeout(4000);


                
                await page.mouse.click(800, 700);

                await page.waitForTimeout(2000);


                
                for (let i = 0; i < 8; i++) {

                    await page.keyboard.press("Tab");

                    await page.waitForTimeout(400);
                }


                
                await page.keyboard.type(
                    item.message,
                    { delay: 80 }
                );

                await page.waitForTimeout(1500);


                
                await page.keyboard.press("Enter");


                console.log("✅ Reply posted");


                
                await fetch(DJANGO_MARK_SENT_API, {

                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        id: item.id
                    })
                });


                console.log("✅ Marked sent");


                await page.waitForTimeout(12000);

            } catch (err) {

                console.log("❌ Reply failed:", err);
            }
        }

    } finally {

        if (browser) await browser.close();

        isRunning = false;

        console.log("✅ Reply Bot Done");
    }
}



cron.schedule("*/15 * * * *", runReplyBot);

// runReplyBot();

