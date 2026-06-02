chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "START_POSTING") {
        processGroups(request.urls, request.data);
    }
});

async function processGroups(urls, data) {
    for (const url of urls) {
        // Create tab and wait for it to load
        const tab = await chrome.tabs.create({ url: url, active: true });
        
        // Wait for tab to be ready (approx 5s for Facebook's heavy JS)
        await new Promise(resolve => setTimeout(resolve, 6000));

        // Inject data into the content script of that tab
        chrome.tabs.sendMessage(tab.id, {
            action: "FILL_POST",
            content: data
        });

        // Delay between groups to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 10000));
    }
}