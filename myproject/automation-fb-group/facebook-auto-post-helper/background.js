/*
Background service worker

Responsible for:
- opening group tabs
- communicating with content scripts
- logging actions
*/

chrome.runtime.onMessage.addListener(
  async (message, sender, sendResponse) => {

    if (message.type === "OPEN_GROUPS") {

      for (const url of message.urls) {

        await chrome.tabs.create({
          url
        });

        await sleep(10000);
      }

      sendResponse({
        success: true
      });
    }

    return true;
  }
);

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}