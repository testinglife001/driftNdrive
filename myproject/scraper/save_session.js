// save_session.js  — run ONCE to capture a clean FB login
const { chromium } = require("playwright");
const path = require("path");

const FB_STATE_PATH = path.resolve(__dirname, "fb_state.json");

(async () => {
    const browser = await chromium.launch({ headless: false });
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto("https://www.facebook.com/login");
    console.log("👉 Log in manually in the browser window.");
    console.log("👉 After you see your feed, press ENTER here.");

    await new Promise(r => process.stdin.once("data", r));

    await context.storageState({ path: FB_STATE_PATH });
    console.log("✅ Session saved to fb_state.json");
    await browser.close();
})();
