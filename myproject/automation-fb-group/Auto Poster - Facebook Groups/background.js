/**
 * background.js
 * Manages tab creation, sequential posting, and rate limiting to comply with Facebook policies.
 */

const POST_DELAY_MS = 60000; // 60 seconds between group posts to avoid spam detection

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'startGroupPosting') {
    handleGroupPosting(message.autoData, message.groupUrls);
    sendResponse({ status: 'started' });
    return true; // Keep channel open for async
  }
});

async function handleGroupPosting(autoData, groupUrls) {
  console.log(`[AutoPoster] Starting posting sequence for ${groupUrls.length} groups.`);

  for (let i = 0; i < groupUrls.length; i++) {
    const url = groupUrls[i];
    console.log(`[AutoPoster] Processing group ${i + 1}/${groupUrls.length}: ${url}`);

    try {
      // Create a new tab for the group
      const tab = await chrome.tabs.create({ url: url, active: true });
      
      // Wait for the tab to fully load
      await waitForTabLoad(tab.id);
      
      // Additional buffer for FB React hydration
      await sleep(3000);

      // Send message to content script in that tab
      const response = await chrome.tabs.sendMessage(tab.id, {
        action: 'fillPostForm',
        payload: autoData.payload
      });

      if (response && response.success) {
        console.log(`[AutoPoster] Successfully posted to ${url}`);
      } else {
        console.warn(`[AutoPoster] Failed to post to ${url}: ${response?.message || 'Unknown error'}`);
      }

      // Close the tab after attempt
      await chrome.tabs.remove(tab.id);

      // Wait before moving to the next group to respect rate limits
      if (i < groupUrls.length - 1) {
        console.log(`[AutoPoster] Waiting ${POST_DELAY_MS / 1000} seconds before next post...`);
        await sleep(POST_DELAY_MS);
      }

    } catch (error) {
      console.error(`[AutoPoster] Error processing ${url}:`, error);
      // If tab was created but failed, attempt to close it
      if (tab && tab.id) {
        try { await chrome.tabs.remove(tab.id); } catch (e) {}
      }
    }
  }
  console.log("[AutoPoster] Posting sequence completed.");
}

function waitForTabLoad(tabId) {
  return new Promise((resolve) => {
    chrome.tabs.onUpdated.addListener(function listener(id, changeInfo) {
      if (id === tabId && changeInfo.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    });
  });
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}