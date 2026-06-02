/**
 * background.js — Service Worker for AutoPoster Extension
 *
 * Responsibilities:
 *   - Coordinate the sequential posting process across multiple Facebook group tabs.
 *   - Fetch automobile image assets as Base64 and relay them to content scripts.
 *   - Manage inter-post delays to comply with Facebook rate-limit expectations.
 *   - Report progress and completion status back to the popup.
 *   - Handle keep-alive pings from the popup to prevent service worker termination.
 */

/* ─────────────────────────── State ─────────────────────────── */

let postingInProgress = false;
let postingState = {
  currentGroupIndex: 0,
  totalGroups: 0,
  results: [],
  autoData: null,
  groupUrls: [],
};

/* ──────────────────── Message Listener ──────────────────── */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    /* Ping / keep-alive from popup to prevent service worker termination */
    case 'ping':
      sendResponse({ action: 'pong' });
      break;

    /* Initiate the multi-group posting process */
    case 'startPosting':
      if (postingInProgress) {
        sendResponse({ success: false, error: 'A posting process is already in progress.' });
        return;
      }
      postingInProgress = true;
      postingState = {
        currentGroupIndex: 0,
        totalGroups: message.groupUrls.length,
        results: [],
        autoData: message.autoData,
        groupUrls: message.groupUrls,
      };
      processGroupsSequentially();
      sendResponse({ success: true, message: 'Posting process initiated.' });
      break;

    /* Query current posting progress */
    case 'getProgress':
      sendResponse({
        inProgress: postingInProgress,
        currentGroupIndex: postingState.currentGroupIndex,
        totalGroups: postingState.totalGroups,
        results: postingState.results,
      });
      break;

    /* Cancel the posting process */
    case 'cancelPosting':
      postingInProgress = false;
      broadcastProgress('cancelled');
      sendResponse({ success: true });
      break;

    default:
      break;
  }
  return true; // Keep the message channel open for async sendResponse
});

/* ────────────── Sequential Group Processing ────────────── */

async function processGroupsSequentially() {
  const { groupUrls, autoData } = postingState;

  for (let i = 0; i < groupUrls.length; i++) {
    if (!postingInProgress) {
      broadcastProgress('cancelled');
      return;
    }

    postingState.currentGroupIndex = i;
    broadcastProgress('processing');

    const result = await processSingleGroup(groupUrls[i], autoData);
    postingState.results.push(result);

    broadcastProgress('step_complete');

    /*
     * Inter-post delay: 30–60 seconds randomised.
     * This is critical to avoid Facebook's anti-spam detection.
     * Adjust these values based on observed rate-limit responses.
     */
    if (i < groupUrls.length - 1 && postingInProgress) {
      const delayMs = randomInt(30000, 60000);
      broadcastProgress('waiting', { nextDelayMs: delayMs });
      await sleep(delayMs);
    }
  }

  postingInProgress = false;
  broadcastProgress('complete');
}

/**
 * Process a single Facebook group: open tab, send data to content script,
 * wait for the content script to complete, then close the tab.
 */
async function processSingleGroup(groupUrl, autoData) {
  const result = { groupUrl, success: false, error: null, fallback: null };
  let tab = null;

  try {
    /* Step 1: Open the group page in a new tab */
    tab = await chrome.tabs.create({ url: groupUrl, active: false });

    /* Step 2: Wait for the tab to finish loading */
    await waitForTabLoad(tab.id);

    /* Step 3: Allow additional time for React hydration and dynamic rendering */
    await sleep(randomInt(3000, 5000));

    /* Step 4: Fetch images as Base64 via the service worker (avoids CORS) */
    let imageBase64Array = [];
    if (autoData.images && autoData.images.length > 0) {
      imageBase64Array = await fetchImagesAsBase64(autoData.images);
    }

    /* Step 5: Send posting instructions to the content script */
    const response = await sendMessagetoContentScript(tab.id, {
      action: 'postToGroup',
      autoData: autoData,
      imageBase64Array: imageBase64Array,
    });

    if (response && response.success) {
      result.success = true;
    } else {
      result.error = response ? response.error : 'No response from content script.';
      result.fallback = response ? response.fallback : null;
    }
  } catch (err) {
    result.error = err.message || String(err);
  } finally {
    /* Close the tab after processing (with a short grace period) */
    if (tab && tab.id) {
      await sleep(2000);
      try {
        await chrome.tabs.remove(tab.id);
      } catch (_) {
        /* Tab may already be closed */
      }
    }
  }

  return result;
}

/* ─────────────── Tab Lifecycle Helpers ─────────────── */

/**
 * Returns a Promise that resolves when the specified tab finishes loading.
 */
function waitForTabLoad(tabId) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error(`Tab ${tabId} did not finish loading within 30 seconds.`));
    }, 30000);

    function listener(updatedTabId, changeInfo) {
      if (updatedTabId === tabId && changeInfo.status === 'complete') {
        clearTimeout(timeout);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }

    chrome.tabs.onUpdated.addListener(listener);
  });
}

/* ───────────── Content Script Communication ───────────── */

/**
 * Send a message to the content script in a given tab.
 * Retries up to `maxRetries` times with a short delay between attempts,
 * as the content script may not be immediately ready.
 */
function sendMessagetoContentScript(tabId, message, maxRetries = 5) {
  return new Promise((resolve, reject) => {
    let attempts = 0;

    function attempt() {
      attempts++;
      chrome.tabs.sendMessage(tabId, message, (response) => {
        if (chrome.runtime.lastError) {
          if (attempts < maxRetries) {
            setTimeout(attempt, 1500);
          } else {
            reject(new Error(chrome.runtime.lastError.message));
          }
        } else {
          resolve(response);
        }
      });
    }

    attempt();
  });
}

/* ─────────────── Image Fetching (Base64) ─────────────── */

/**
 * Fetches each image URL and converts it to a Base64 data URI.
 * This is performed in the service worker context to bypass CORS
 * restrictions that would affect the content script.
 */
async function fetchImagesAsBase64(imageUrls) {
  const results = [];

  for (const url of imageUrls) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const base64 = await blobToBase64(blob);
      results.push({
        base64: base64,
        mimeType: blob.type || 'image/jpeg',
        filename: extractFilename(url),
      });
    } catch (err) {
      console.error(`[AutoPoster BG] Failed to fetch image ${url}:`, err);
      results.push(null); // Placeholder — content script will skip nulls
    }
  }

  return results.filter(Boolean);
}

/**
 * Convert a Blob to a Base64 data URI string.
 */
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Extract a filename from a URL path for the File object.
 */
function extractFilename(url) {
  try {
    const pathname = new URL(url).pathname;
    const parts = pathname.split('/');
    return parts[parts.length - 1] || 'image.jpg';
  } catch {
    return 'image.jpg';
  }
}

/* ──────────────── Progress Broadcasting ──────────────── */

/**
 * Broadcast progress to the popup (and any other listeners).
 * The popup listens for these messages to update its UI.
 */
function broadcastProgress(status, extra = {}) {
  const payload = {
    action: 'postingProgress',
    status: status,
    currentGroupIndex: postingState.currentGroupIndex,
    totalGroups: postingState.totalGroups,
    results: postingState.results,
    ...extra,
  };

  chrome.runtime.sendMessage(payload).catch(() => {
    /* Popup may be closed — silently ignore */
  });
}

/* ──────────────────── Utility Functions ──────────────────── */

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}