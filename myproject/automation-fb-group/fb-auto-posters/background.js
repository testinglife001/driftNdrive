// background.js - Orchestration
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "START_POSTING") {
        processGroups(request.urls);
    }
});

async function processGroups(urls) {
    for (const url of urls) {
        const tab = await chrome.tabs.create({ url, active: true });
        
        // Wait for page load and a random delay for "human-like" behavior
        await new Promise(r => setTimeout(r, 5000));
        
        // Inject automation trigger
        chrome.tabs.sendMessage(tab.id, { action: "EXECUTE_POST" });
        
        // Wait for a significant delay between groups (e.g., 30-60 seconds)
        // to comply with anti-spam policies
        await new Promise(r => setTimeout(r, 45000));
    }
}