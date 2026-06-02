const fs = require('fs');
const path = require('path');
const { extractPostsFromPayloadHtml, extractPostsFromScriptJson, extractIntentTextsFromScriptJson, hasBuyerIntent, cleanPostText } = require('./scraper');

const html = fs.readFileSync(path.resolve(__dirname, 'fb_dom_dump.html'), 'utf8');
const TARGET_GROUP_ID = "1494416699026734";

console.log("--- Testing extractPostsFromPayloadHtml ---");
const payloadPosts = extractPostsFromPayloadHtml(html, TARGET_GROUP_ID, 10);
console.log(`Found ${payloadPosts.length} posts`);
payloadPosts.forEach((p, i) => {
    console.log(`[${i}] URL: ${p.rawUrl}`);
    console.log(`    Text: ${p.rawText.substring(0, 100)}...`);
});

console.log("\n--- Testing extractPostsFromScriptJson ---");
const scriptJsonPosts = extractPostsFromScriptJson(html, TARGET_GROUP_ID, 10);
console.log(`Found ${scriptJsonPosts.length} posts`);
scriptJsonPosts.forEach((p, i) => {
    console.log(`[${i}] URL: ${p.rawUrl}`);
    console.log(`    Text: ${p.rawText.substring(0, 100)}...`);
});

console.log("\n--- Testing extractIntentTextsFromScriptJson ---");
const intentTextPosts = extractIntentTextsFromScriptJson(html, 10);
console.log(`Found ${intentTextPosts.length} posts`);
intentTextPosts.forEach((p, i) => {
    console.log(`[${i}] Text: ${p.rawText.substring(0, 100)}...`);
});

const allPosts = [...payloadPosts, ...scriptJsonPosts, ...intentTextPosts];
console.log(`\n--- Total Candidates: ${allPosts.length} ---`);

let matches = 0;
allPosts.forEach((p, i) => {
    const text = cleanPostText(p.rawText);
    if (hasBuyerIntent(text)) {
        matches++;
        console.log(`[MATCH] Post ${i}: ${text.substring(0, 100)}...`);
    }
});
console.log(`\nTotal matches: ${matches}`);
