/**
 * background.js — Service worker for the Auto Poster extension (MV3).
 *
 * Responsibilities:
 *   1. Listen for messages from popup.js and relay commands.
 *   2. Fetch automobile data from the Django API.
 *   3. Fetch images as base64 (service-worker compatible).
 *   4. Orchestrate sequential posting to Facebook groups:
 *        a. Open group URL in a new tab.
 *        b. Wait for the page + content script to be ready.
 *        c. Send post data + image data to the content script.
 *        d. Receive results and post callbacks to Django.
 *   5. Enforce delays between posts for rate-limit compliance.
 *   6. Persist status / errors to chrome.storage.local.
 *
 * COMPLIANCE NOTE:
 *   This extension simulates real user actions.  It does NOT call any
 *   undocumented Facebook API.  All interactions happen through the DOM,
 *   just as a human would.  Delays are inserted between posts to avoid
 *   triggering anti-spam protections.
 */

/* ------------------------------------------------------------------ */
/*  CONSTANTS                                                          */
/* ------------------------------------------------------------------ */

const DEFAULT_API_BASE = "http://localhost:8000";
const DEFAULT_POST_DELAY_SEC = 30;    // seconds between group posts
const MIN_POST_DELAY_SEC = 10;        // safety floor
const PAGE_LOAD_WAIT_MS = 5000;       // extra wait after tab load
const CONTENT_SCRIPT_READY_RETRIES = 10;
const CONTENT_SCRIPT_RETRY_INTERVAL_MS = 1000;

/* ------------------------------------------------------------------ */
/*  IMAGE CACHE                                                        */
/* ------------------------------------------------------------------ */

/** Maps URL → { base64, mimeType } to avoid re-downloading. */
const imageCache = new Map();

/**
 * Fetch an image URL and convert to base64.
 * Uses only APIs available in MV3 service workers.
 */
async function fetchImageAsBase64(url) {
  if (imageCache.has(url)) return imageCache.get(url);

  const response = await fetch(url);
  if (!response.ok) throw new Error(`Image fetch failed: ${response.status} — ${url}`);

  const mimeType = response.headers.get("Content-Type") || "image/jpeg";
  const arrayBuffer = await response.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  // Chunked conversion to avoid call-stack overflow on large images
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(
      null,
      bytes.subarray(i, Math.min(i + chunkSize, bytes.length))
    );
  }

  const result = { base64: btoa(binary), mimeType };
  imageCache.set(url, result);
  return result;
}

/**
 * Pre-fetch all image URLs for an automobile listing.
 * Returns a map of URL → { base64, mimeType }.
 */
async function prefetchImages(photoUrls) {
  const map = {};
  for (const url of (photoUrls || [])) {
    try {
      map[url] = await fetchImageAsBase64(url);
    } catch (err) {
      console.warn(`[AutoPoster] Failed to prefetch image: ${url}`, err);
    }
  }
  return map;
}

/* ------------------------------------------------------------------ */
/*  DJANGO API HELPERS                                                 */
/* ------------------------------------------------------------------ */

/**
 * Fetch automobile data from the Django `/automobile/<id>/automation-data/` endpoint.
 *
 * @param {string} apiBase - e.g. "http://localhost:8000"
 * @param {string} token   - DRF Token (or empty string).
 * @param {number} autoId  - Automobile primary key.
 * @returns {Promise<object>} - { automobile, mode, payload }
 */
async function fetchAutomobileData(apiBase, token, autoId) {
  const url = `${apiBase}/automobile/${autoId}/automation-data/?mode=group_post`;
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Token ${token}`;

  const resp = await fetch(url, { headers });
  if (!resp.ok) {
    const body = await resp.text();
    throw new Error(`API ${resp.status}: ${body}`);
  }
  return resp.json();
}

/**
 * Send a result callback to Django `/automobile/automation/callback/`.
 */
async function sendCallback(apiBase, token, payload) {
  const url = `${apiBase}/automobile/automation/callback/`;
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Token ${token}`;

  try {
    const resp = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      console.warn(`[AutoPoster] Callback failed: ${resp.status}`);
    }
  } catch (err) {
    console.warn("[AutoPoster] Callback error:", err);
  }
}

/* ------------------------------------------------------------------ */
/*  TAB MANAGEMENT                                                     */
/* ------------------------------------------------------------------ */

/**
 * Wait for a tab to finish loading.
 * @param {number} tabId
 * @param {number} [timeoutMs=30000]
 * @returns {Promise<void>}
 */
function waitForTabLoad(tabId, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      // Resolve anyway — the tab may already be loaded
      resolve();
    }, timeoutMs);

    function listener(updatedTabId, changeInfo) {
      if (updatedTabId === tabId && changeInfo.status === "complete") {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }

    chrome.tabs.onUpdated.addListener(listener);

    // Check if already complete
    chrome.tabs.get(tabId).then((tab) => {
      if (tab.status === "complete") {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }).catch(() => {});
  });
}

/**
 * Send a message to the content script in `tabId`, retrying until
 * the content script is ready.
 */
async function sendToContentScript(tabId, message, maxRetries = CONTENT_SCRIPT_READY_RETRIES) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await chrome.tabs.sendMessage(tabId, message);
      return response;
    } catch (err) {
      if (attempt === maxRetries) throw err;
      await new Promise((r) => setTimeout(r, CONTENT_SCRIPT_RETRY_INTERVAL_MS));
    }
  }
}

/* ------------------------------------------------------------------ */
/*  MAIN POSTING ORCHESTRATOR                                         */
/* ------------------------------------------------------------------ */

/**
 * Post an automobile listing to a list of Facebook groups sequentially.
 *
 * For each group:
 *   1. Open group URL in a new tab.
 *   2. Wait for the page to load and content script to be ready.
 *   3. Send automobile data + images to the content script.
 *   4. Content script automates the DOM interaction.
 *   5. Receive result, send callback to Django.
 *   6. Close tab, wait before the next group.
 *
 * @param {object} options
 * @param {string[]}   options.groupUrls   - Facebook group URLs.
 * @param {object}     options.autoData    - Full API response.
 * @param {object}     options.imageDataMap - URL → { base64, mimeType }.
 * @param {string}     options.apiBase
 * @param {string}     options.apiToken
 * @param {number}     options.delaySec    - Delay between posts.
 * @param {Function}   options.onProgress  - (index, total, groupUrl, result) => void
 * @returns {Promise<object[]>} - Array of per-group results.
 */
async function postToGroups({
  groupUrls,
  autoData,
  imageDataMap,
  apiBase,
  apiToken,
  delaySec,
  onProgress,
}) {
  const results = [];
  const automobileId = autoData.automobile.id;

  for (let i = 0; i < groupUrls.length; i++) {
    const groupUrl = groupUrls[i].trim();
    if (!groupUrl) continue;

    const logPrefix = `[${i + 1}/${groupUrls.length}]`;

    // Notify popup of progress
    if (onProgress) onProgress(i, groupUrls.length, groupUrl, null);

    try {
      // ---- Step 1: Open group tab ----
      const tab = await chrome.tabs.create({ url: groupUrl, active: true });

      // ---- Step 2: Wait for page load + extra settle time ----
      await waitForTabLoad(tab.id);
      await new Promise((r) => setTimeout(r, PAGE_LOAD_WAIT_MS));

      // ---- Step 3: Send data to content script ----
      const contentResponse = await sendToContentScript(tab.id, {
        action: "createPost",
        autoData: autoData.automobile,
        payload: autoData.payload,
        imageDataMap: imageDataMap,
      });

      const result = {
        groupUrl,
        success: contentResponse.success,
        message: contentResponse.message || "",
        postUrl: contentResponse.postUrl || "",
        clipboardFallback: contentResponse.clipboardFallback || false,
      };
      results.push(result);

      // ---- Step 4: Callback to Django ----
      await sendCallback(apiBase, apiToken, {
        automobile_id: automobileId,
        mode: "group_post",
        status: result.success ? "success" : "failed",
        group_url: groupUrl,
        post_url: result.postUrl,
        message: result.message,
        error: result.success ? "" : result.message,
      });

      // ---- Step 5: Close tab ----
      await chrome.tabs.remove(tab.id).catch(() => {});

    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`${logPrefix} Error:`, errMsg);
      results.push({ groupUrl, success: false, message: errMsg });

      // Report failure to Django
      await sendCallback(apiBase, apiToken, {
        automobile_id: automobileId,
        mode: "group_post",
        status: "failed",
        group_url: groupUrl,
        error: errMsg,
      });
    }

    // ---- Step 6: Delay before next group (rate-limit compliance) ----
    if (i < groupUrls.length - 1) {
      const effectiveDelay = Math.max(delaySec, MIN_POST_DELAY_SEC);
      console.log(`[AutoPoster] Waiting ${effectiveDelay}s before next post…`);
      await new Promise((r) => setTimeout(r, effectiveDelay * 1000));
    }
  }

  // Final progress notification
  if (onProgress) onProgress(groupUrls.length, groupUrls.length, "", results);

  return results;
}

/* ------------------------------------------------------------------ */
/*  MESSAGE LISTENER (from popup.js)                                   */
/* ------------------------------------------------------------------ */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "fetchAutomobile") {
    const { apiBase, apiToken, autoId } = message;

    fetchAutomobileData(apiBase, apiToken, autoId)
      .then((data) => sendResponse({ success: true, data }))
      .catch((err) => sendResponse({ success: false, error: err.message }));

    return true; // keep sendResponse channel open for async
  }

  if (message.action === "postToGroups") {
    const {
      groupUrls,
      autoData,
      apiBase,
      apiToken,
      delaySec,
    } = message;

    // Pre-fetch images, then start posting
    (async () => {
      try {
        // 1. Pre-fetch images
        const photoUrls = autoData.payload?.photos || autoData.automobile?.all_image_urls || [];
        const imageDataMap = await prefetchImages(photoUrls);

        // 2. Post sequentially
        const results = await postToGroups({
          groupUrls,
          autoData,
          imageDataMap,
          apiBase,
          apiToken,
          delaySec: Math.max(delaySec, MIN_POST_DELAY_SEC),
          onProgress: (index, total, groupUrl, result) => {
            // Forward progress to popup
            chrome.runtime.sendMessage({
              action: "postProgress",
              index,
              total,
              groupUrl,
              result,
            }).catch(() => {}); // popup might be closed
          },
        });

        sendResponse({ success: true, results });
      } catch (err) {
        sendResponse({ success: false, error: err.message });
      }
    })();

    return true; // async response
  }

  if (message.action === "clearLogs") {
    chrome.storage.local.set({ errorLog: [], statusLog: [] }, () => {
      sendResponse({ success: true });
    });
    return true;
  }
});

/* ------------------------------------------------------------------ */
/*  SERVICE WORKER LIFECYCLE                                           */
/* ------------------------------------------------------------------ */

chrome.runtime.onInstalled.addListener(() => {
  console.log("[AutoPoster] Extension installed.");
  chrome.storage.local.set({
    apiBaseUrl: DEFAULT_API_BASE,
    postDelaySec: DEFAULT_POST_DELAY_SEC,
    errorLog: [],
    statusLog: [],
  });
});