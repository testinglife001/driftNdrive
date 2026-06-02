chrome.runtime.onInstalled.addListener(() => {
  console.log("AutoListing Pro installed.");
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === "SAVE_STORAGE") {
    chrome.storage.local.set(request.data, () => sendResponse({ status: "saved" }));
    return true;
  }
});
