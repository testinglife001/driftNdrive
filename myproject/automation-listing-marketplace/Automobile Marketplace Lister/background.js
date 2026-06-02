const DJANGO_API_BASE = "http://localhost:8000/api/automobile"; // Update with your actual domain
const MAX_LISTINGS_PER_HOUR = 5;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "START_AUTOMATION") {
    handleAutomationStart(request.autoId, sendResponse);
    return true; // Keep message channel open for async response
  }
});

async function handleAutomationStart(autoId, sendResponse) {
  try {
    // 1. Check Rate Limits
    const passed = await checkRateLimit();
    if (!passed) {
      sendResponse({ success: false, error: "Rate limit exceeded. Try again later." });
      return;
    }

    // 2. Fetch Data from Django Backend
    const response = await fetch(`${DJANGO_API_BASE}/${autoId}/marketplace_data/`);
    if (!response.ok) throw new Error(`Backend API returned status ${response.status}`);
    
    const vehicleData = await response.json();

    // 3. Open Facebook Marketplace Page
    const fbTab = await chrome.tabs.create({ url: "https://www.facebook.com/marketplace/create/vehicle" });

    // 4. Wait for the tab to load fully, then seed data using storage
    chrome.tabs.onUpdated.addListener(function listener(tabId, info) {
      if (tabId === fbTab.id && info.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener);
        
        // Save vehicle data locally so the content script can retrieve it
        chrome.storage.local.set({ currentVehicle: vehicleData }, () => {
          // Send execution command to content script
          chrome.tabs.sendMessage(fbTab.id, { action: "EXECUTE_FILL" });
        });
      }
    });

    sendResponse({ success: true });
  } catch (error) {
    console.error(error);
    sendResponse({ success: false, error: error.message });
  }
}

async function checkRateLimit() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['listingsTimestamps'], (result) => {
      const now = Date.now();
      let timestamps = result.listingsTimestamps || [];
      
      // Filter out timestamps older than 1 hour
      timestamps = timestamps.filter(ts => now - ts < 3600000);
      
      if (timestamps.length >= MAX_LISTINGS_PER_HOUR) {
        resolve(false);
      } else {
        timestamps.push(now);
        chrome.storage.local.set({ listingsTimestamps: timestamps }, () => {
          resolve(true);
        });
      }
    });
  });
}