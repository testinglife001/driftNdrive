// login.js
// JavaScript
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('https://facebook.com');
  console.log("Please log in to Facebook manually. Waiting 60 seconds...");
  await page.waitForTimeout(60000); // 60 seconds to log in
  await context.storageState({ path: 'fb_state.json' });
  await browser.close();
})();
