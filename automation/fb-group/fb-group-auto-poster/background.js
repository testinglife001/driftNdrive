/**
 * background.js — Service Worker for AutoPost Extension
 *
 * PURPOSE:
 *   Orchestrates the sequential multi-group posting process. Acts as the
 *   central coordinator between the popup UI and the content scripts
 *   injected into Facebook group tabs.
 *
 * RESPONSIBILITIES:
 *   1. Receive "startPosting" command from the popup with group URLs and
 *      automobile data.
 *   2. Process groups sequentially — one tab at a time — to remain compliant
 *      with Facebook's anti-spam expectations.
 *   3. Fetch automobile images as Base64 data URIs in the service-worker
 *      context (bypassing CORS restrictions that affect content scripts).
 *   4. Relay automobile data and Base64 images to the content script in
 *      each newly opened tab.
 *   5. Enforce randomised inter-post delays (30–60 seconds) between groups.
 *   6. Broadcast real-time progress updates back to the popup.
 *   7. Respond to keep-alive pings to prevent MV3 service-worker termination
 *      during lengthy posting sessions.
 */

/* ======================================================================
   STATE
   ====================================================================== */

let postingInProgress = false;

let postingState = {
  currentGroupIndex: 0,
  totalGroups: 0,
  results: [],
  autoData: null,
  groupUrls: [],
};

/* ======================================================================
   MESSAGE LISTENER
   ====================================================================== */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    /* ---- Keep-alive ping from popup ---- */
    case 'ping':
      sendResponse({ action: 'pong' });
      break;

    /* ---- Initiate the multi-group posting process ---- */
    case 'startPosting':
      if (postingInProgress) {
        sendResponse({
          success: false,
          error: 'A posting process is already running. Please wait or cancel.',
        });
        return true;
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

    /* ---- Query current progress ---- */
    case 'getProgress':
      sendResponse({
        inProgress: postingInProgress,
        currentGroupIndex: postingState.currentGroupIndex,
        totalGroups: postingState.totalGroups,
        results: postingState.results,
      });
      break;

    /* ---- Cancel the running process ---- */
    case 'cancelPosting':
      postingInProgress = false;
      broadcastProgress('cancelled');
      sendResponse({ success: true });
      break;

    default:
      break;
  }
  return true; // Keep message channel open for asynchronous sendResponse
});

/* ======================================================================
   SEQUENTIAL GROUP PROCESSING
   ====================================================================== */

/**
 * Process each group URL one at a time with inter-post delays.
 * This sequential approach is critical for Facebook compliance —
 * opening and posting to many tabs simultaneously would trigger
 * anti-spam detection.
 */
async function processGroupsSequentially() {
  const { groupUrls, autoData } = postingState;

  for (let i = 0; i < groupUrls.length; i++) {
    /* Abort if the user cancelled */
    if (!postingInProgress) {
      broadcastProgress('cancelled');
      return;
    }

    postingState.currentGroupIndex = i;
    broadcastProgress('processing');

    /* Process a single group */
    const result = await processSingleGroup(groupUrls[i], autoData);
    postingState.results.push(result);

    broadcastProgress('step_complete');

    /*
     * INTER-POST DELAY — 30 to 60 seconds, randomised.
     * This delay is non-negotiable for Facebook policy compliance.
     * Reducing it risks account restrictions or bans.
     * Do NOT set this below 30 seconds under any circumstances.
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
 * Open a single group URL in a new tab, send posting instructions
 * to the content script, wait for completion, then close the tab.
 *
 * @param {string} groupUrl  — Full URL of the Facebook group page.
 * @param {Object} autoData  — Automobile listing object from the Django API.
 * @returns {Promise<Object>} — Result object { groupUrl, success, error, fallback }
 */
async function processSingleGroup(groupUrl, autoData) {
  const result = { groupUrl, success: false, error: null, fallback: null };
  let tab = null;

  try {
    /* Step 1 — Open the group page in a new background tab */
    tab = await chrome.tabs.create({ url: groupUrl, active: false });

    /* Step 2 — Wait for the tab to report loading complete */
    await waitForTabLoad(tab.id);

    /* Step 3 — Additional grace period for React hydration / AJAX rendering */
    await sleep(randomInt(3000, 5000));

    /* Step 4 — Fetch images as Base64 (service-worker context avoids CORS) */
    let imageBase64Array = [];
    if (autoData.images && autoData.images.length > 0) {
      imageBase64Array = await fetchImagesAsBase64(autoData.images);
    }

    /* Step 5 — Send posting command to the content script */
    const response = await sendMessageToContentScript(tab.id, {
      action: 'postToGroup',
      autoData: autoData,
      imageBase64Array: imageBase64Array,
    });

    if (response && response.success) {
      result.success = true;
      result.approvalPending = response.approvalPending || false;
    } else {
      result.error = response ? response.error : 'No response from content script.';
      result.fallback = response ? response.fallback : null;
    }
  } catch (err) {
    result.error = err.message || String(err);
  } finally {
    /* Close the tab after a short grace period */
    if (tab && tab.id) {
      await sleep(2000);
      try { await chrome.tabs.remove(tab.id); } catch (_) { /* already closed */ }
    }
  }

  return result;
}

/* ======================================================================
   TAB LIFECYCLE HELPERS
   ====================================================================== */

/**
 * Returns a Promise that resolves when the given tab finishes loading.
 * Rejects after a 30-second timeout.
 *
 * @param {number} tabId
 * @returns {Promise<void>}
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

/* ======================================================================
   CONTENT SCRIPT COMMUNICATION
   ====================================================================== */

/**
 * Send a message to the content script in the specified tab.
 * Retries up to `maxRetries` times with a delay between attempts,
 * because the content script may not be immediately ready to receive
 * messages after the page loads.
 *
 * @param {number} tabId
 * @param {Object} message
 * @param {number} [maxRetries=6]
 * @returns {Promise<Object>}
 */
function sendMessageToContentScript(tabId, message, maxRetries = 6) {
  return new Promise((resolve, reject) => {
    let attempts = 0;

    function attempt() {
      attempts++;
      chrome.tabs.sendMessage(tabId, message, (response) => {
        if (chrome.runtime.lastError) {
          if (attempts < maxRetries) {
            setTimeout(attempt, 2000);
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

/* ======================================================================
   IMAGE FETCHING — BASE64 CONVERSION
   ====================================================================== */

/**
 * Fetch each image URL and convert it to a Base64 data URI.
 * This must happen in the service worker because content scripts
 * cannot fetch cross-origin image resources due to CORS.
 *
 * @param {string[]} imageUrls
 * @returns {Promise<Array<{base64: string, mimeType: string, filename: string}>>}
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
      console.error(`[AutoPost BG] Failed to fetch image ${url}:`, err);
      results.push(null); // Placeholder; content script will skip nulls
    }
  }

  return results.filter(Boolean);
}

/**
 * Convert a Blob to a Base64 data URI string.
 * @param {Blob} blob
 * @returns {Promise<string>}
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
 * @param {string} url
 * @returns {string}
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

/* ======================================================================
   PROGRESS BROADCASTING
   ====================================================================== */

/**
 * Broadcast progress updates to the popup and any other listeners.
 * The popup uses these messages to update its status area and progress bar.
 *
 * @param {string} status  — 'processing' | 'step_complete' | 'waiting' | 'complete' | 'cancelled'
 * @param {Object} [extra] — Additional data (e.g. nextDelayMs)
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

/* ======================================================================
   UTILITY FUNCTIONS
   ====================================================================== */

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}