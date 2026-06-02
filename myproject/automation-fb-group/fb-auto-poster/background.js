/**
 * background.js — Manifest V3 Service Worker
 *
 * Responsibilities:
 *  1. Listen for commands from popup.
 *  2. Fetch automobile data from the Django API.
 *  3. Fetch images from Cloudinary and convert to base64 for content script.
 *  4. Open Facebook group tabs, coordinate content scripts to post.
 *  5. Enforce rate limits and delays between posts.
 *  6. Store progress in chrome.storage.local for popup to read.
 */

/* ──────────────────────────── Constants ──────────────────────────── */

const MAX_GROUPS_PER_BATCH = 10;
const DELAY_BETWEEN_TABS_MS = 12000;   // 12 s between opening each group tab
const DELAY_BEFORE_POST_MS = 4000;      // 4 s wait after tab loads before posting
const TAB_LOAD_TIMEOUT_MS = 30000;      // 30 s max wait for tab + content script ready
const IMAGE_FETCH_TIMEOUT_MS = 15000;   // 15 s per image download

/* ──────────────────────── Message Listener ───────────────────────── */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Handle async responses — return true to keep the channel open
  if (message.action === 'fetchAutomobile') {
    handleFetchAutomobile(message)
      .then(sendResponse)
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.action === 'startPosting') {
    handleStartPosting(message)
      .then(sendResponse)
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.action === 'fetchImage') {
    handleFetchImage(message)
      .then(sendResponse)
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.action === 'getProgress') {
    chrome.storage.local.get('postingProgress', (data) => {
      sendResponse(data.postingProgress || { status: 'idle', logs: [] });
    });
    return true;
  }
});

/* ──────────────── Handler: Fetch Automobile Data ─────────────────── */

async function handleFetchAutomobile({ autoId, apiBaseUrl, apiKey }) {
  const url = `${apiBaseUrl}/api/automobiles/${autoId}/`;
  const headers = { 'Accept': 'application/json' };
  if (apiKey) headers['Authorization'] = `Token ${apiKey}`;

  const response = await fetch(url, { headers });

  if (!response.ok) {
    throw new Error(`API returned ${response.status}: ${response.statusText}`);
  }

  const data = await response.json();

  // Normalise image field — support both "images" (list) and "image" (single URL)
  const imageUrls = [];
  if (Array.isArray(data.images)) {
    data.images.forEach(img => {
      imageUrls.push(typeof img === 'string' ? img : img.url);
    });
  } else if (data.image) {
    imageUrls.push(data.image);
  }

  return { success: true, data, imageUrls };
}

/* ──────────────── Handler: Fetch Single Image ───────────────────── */

/**
 * Fetches an image URL and returns base64-encoded data.
 * Used by the content script when it needs an image blob
 * (content scripts can't fetch cross-origin Cloudinary URLs due to CORS).
 */
async function handleFetchImage({ imageUrl }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), IMAGE_FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(imageUrl, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!response.ok) throw new Error(`Image fetch failed: ${response.status}`);

    const contentType = response.headers.get('content-type') || 'image/jpeg';
    const arrayBuffer = await response.arrayBuffer();
    const base64 = arrayBufferToBase64(arrayBuffer);

    return { success: true, base64, contentType };
  } catch (err) {
    clearTimeout(timeoutId);
    throw new Error(`Failed to fetch image: ${err.message}`);
  }
}

/**
 * Convert ArrayBuffer to a base64 string inside the service worker
 * (FileReader is not available in SW context).
 */
function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 8192;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, chunk);
  }
  return btoa(binary);
}

/* ──────────────── Handler: Start Posting Sequence ────────────────── */

async function handleStartPosting({ autoData, imageUrls, groupUrls, apiBaseUrl, apiKey }) {
  // Enforce max groups per batch
  const urls = groupUrls.slice(0, MAX_GROUPS_PER_BATCH);
  const totalGroups = urls.length;

  // Initialise progress storage
  const progress = {
    status: 'running',
    current: 0,
    total: totalGroups,
    results: [],
    logs: [`Posting started — ${totalGroups} group(s) in queue.`]
  };
  await saveProgress(progress);

  // Pre-fetch all images in the background (so content scripts don't have to)
  let imageDataList = [];
  if (imageUrls && imageUrls.length > 0) {
    progress.logs.push(`Pre-fetching ${imageUrls.length} image(s)…`);
    await saveProgress(progress);

    for (const imgUrl of imageUrls) {
      try {
        const result = await handleFetchImage({ imageUrl: imgUrl });
        imageDataList.push({
          base64: result.base64,
          contentType: result.contentType,
          originalUrl: imgUrl
        });
        progress.logs.push(`  ✓ Fetched image: ${imgUrl.substring(0, 60)}…`);
      } catch (err) {
        progress.logs.push(`  ✗ Image fetch failed: ${err.message}`);
      }
      await saveProgress(progress);
    }
  }

  // Iterate over each group URL
  for (let i = 0; i < urls.length; i++) {
    const groupUrl = urls[i];
    progress.current = i + 1;
    progress.logs.push(`\n[${i + 1}/${totalGroups}] Opening ${groupUrl}`);
    await saveProgress(progress);

    try {
      const result = await postToGroupTab(groupUrl, autoData, imageDataList);
      progress.results.push({ url: groupUrl, ...result });
      progress.logs.push(`  ${result.success ? '✓' : '✗'} ${result.message}`);
    } catch (err) {
      progress.results.push({ url: groupUrl, success: false, message: err.message });
      progress.logs.push(`  ✗ Error: ${err.message}`);
    }

    await saveProgress(progress);

    // Delay before opening the next group tab (rate limit / anti-spam)
    if (i < urls.length - 1) {
      progress.logs.push(`  ⏳ Waiting ${DELAY_BETWEEN_TABS_MS / 1000}s before next group…`);
      await saveProgress(progress);
      await delay(DELAY_BETWEEN_TABS_MS);
    }
  }

  progress.status = 'complete';
  progress.logs.push('\n✅ Posting sequence complete.');
  await saveProgress(progress);
  return { success: true, results: progress.results };
}

/* ───────────── Open Tab → Wait → Send Message to Content ────────── */

async function postToGroupTab(groupUrl, autoData, imageDataList) {
  // 1. Create a new tab with the group URL
  const tab = await chrome.tabs.create({ url: groupUrl, active: false });

  // 2. Wait until the content script signals it's ready
  await waitForContentScriptReady(tab.id, TAB_LOAD_TIMEOUT_MS);

  // Extra settle time for Facebook's JS rendering
  await delay(DELAY_BEFORE_POST_MS);

  // 3. Send posting instructions to the content script
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(
      tab.id,
      {
        action: 'postToGroup',
        autoData,
        imageDataList
      },
      (response) => {
        // Close the tab after posting (whether success or failure)
        chrome.tabs.remove(tab.id).catch(() => {});

        if (chrome.runtime.lastError) {
          resolve({
            success: false,
            message: `Content script error: ${chrome.runtime.lastError.message}`
          });
        } else {
          resolve(response || { success: false, message: 'No response from content script' });
        }
      }
    );
  });
}

/**
 * Wait for the content script on the given tab to send a "contentScriptReady" message.
 */
function waitForContentScriptReady(tabId, timeout) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.runtime.onMessage.removeListener(listener);
      reject(new Error('Timed out waiting for content script to be ready'));
    }, timeout);

    function listener(message, sender) {
      if (message.action === 'contentScriptReady' && sender.tab?.id === tabId) {
        clearTimeout(timer);
        chrome.runtime.onMessage.removeListener(listener);
        resolve();
      }
    }

    chrome.runtime.onMessage.addListener(listener);
  });
}

/* ──────────────────────── Utility Helpers ────────────────────────── */

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function saveProgress(progress) {
  await chrome.storage.local.set({ postingProgress: progress });
}

/* ────── Format automobile data into a Facebook-friendly post ─────── */

function formatAutoPost(autoData) {
  let post = `🚗 ${autoData.title || ''}\n\n`;

  if (autoData.make)   post += `✨ Make: ${autoData.make}\n`;
  if (autoData.brand)  post += `🏷️ Brand: ${autoData.brand}\n`;
  if (autoData.model)  post += `📋 Model: ${autoData.model}\n`;
  if (autoData.price)  post += `💰 Price: $${Number(autoData.price).toLocaleString()}\n`;

  if (autoData.features) {
    post += `\n⭐ Features:\n`;
    const features = autoData.features.split(',').map(f => f.trim()).filter(Boolean);
    features.forEach(f => { post += `  • ${f}\n`; });
  }

  if (autoData.description) {
    post += `\n📝 ${autoData.description}\n`;
  }

  return post.trim();
}