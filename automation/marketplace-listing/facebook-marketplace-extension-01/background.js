// background.js — service worker
// Receives message from popup, opens FB tab, injects data

const DJANGO_BASE = "http://localhost:8000/api";
const FB_CREATE_URL = "https://www.facebook.com/marketplace/create/vehicle";

chrome.runtime.onMessage.addListener(async (msg, sender, sendResponse) => {
  if (msg.action === "POST_LISTING") {
    const { listingId, authToken } = msg;

    // 1. Fetch listing from Django
    const res = await fetch(`${DJANGO_BASE}/listings/${listingId}/`, {
      headers: { "Authorization": `Token ${authToken}` }
    });
    const data = await res.json();

    // 2. Open / reuse FB Marketplace tab
    const tabs = await chrome.tabs.query({
      url: "https://www.facebook.com/marketplace/create/*"
    });
    let tab;
    if (tabs.length > 0) {
      tab = tabs[0];
      await chrome.tabs.update(tab.id, { url: FB_CREATE_URL, active: true });
    } else {
      tab = await chrome.tabs.create({ url: FB_CREATE_URL });
    }

    // 3. Wait for page load, then send data to content script
    chrome.tabs.onUpdated.addListener(function listener(tabId, info) {
      if (tabId === tab.id && info.status === "complete") {
        chrome.tabs.onUpdated.removeListener(listener);
        setTimeout(() => {
          chrome.tabs.sendMessage(tab.id, {
            action: "FILL_FORM", listing: data
          });
        }, 2000); // FB React needs time to hydrate
      }
    });
  }
  return true; // keep channel open for async
});