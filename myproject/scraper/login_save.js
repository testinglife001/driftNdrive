// login_save.js
const { chromium } = require('playwright');

(async()=>{

 const browser=await chromium.launch({
   headless:false
 });

 const context=await browser.newContext();

 const page=await context.newPage();

 await page.goto("https://facebook.com");

 console.log("LOGIN MANUALLY NOW");

 await page.waitForTimeout(60000);

 await context.storageState({
   path:"../backend/fb_state.json"
 });

 console.log("AUTH SAVED");

 await browser.close();

})();
