// ================================================================
// background.js — Manifest V3 Service Worker
// ================================================================
// Responsibilities:
//   1. Fetch automobile data from Django API (no CORS restrictions here)
//   2. Proxy image downloads for the content script
//   3. Rate-limit enforcement (max N listings/hour)
//   4. Tab management & content-script injection
//   5. Persist automation state across popup reopens
// ================================================================

/* ---------- constants ---------- */
const DEFAULT_SETTINGS = {
  apiBaseUrl: "http://localhost:8000",
  apiToken: "",
  maxListingsPerHour: 3,
  maxListingsPerDay: 10,
  minDelayMs: 800,
  maxDelayMs: 3000,
  typingDelayMin: 30,
  typingDelayMax: 120,
};

const FB_MARKETPLACE_CREATE_URL =
  "https://www.facebook.com/marketplace/create/vehicle";

/* ---------- state ---------- */
let listingHistory = []; // timestamps of recent listings

/* ---------- helpers ---------- */
function withinLastHour(ts) {
  return Date.now() - ts < 3600000;
}
function withinLastDay(ts) {
  return Date.now() - ts < 86400000;
}
function hourlyCount() {
  return listingHistory.filter(withinLastHour).length;
}
function dailyCount() {
  return listingHistory.filter(withinLastDay).length;
}

/**
 * Read settings from chrome.storage (returns DEFAULTS if not yet saved)
 */
async function getSettings() {
  const data = await chrome.storage.local.get("settings");
  return { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
}

/**
 * Build headers for Django API requests (includes token if set)
 */
function buildHeaders(settings) {
  const h = { "Content-Type": "application/json" };
  if (settings.apiToken) h["Authorization"] = `Token ${settings.apiToken}`;
  return h;
}

/* ---------- core: fetch automobile data ---------- */
async function fetchAutomobileData(autoId) {
  const settings = await getSettings();
  const url = `${settings.apiBaseUrl}/api/automobile/${autoId}/extension-data/`;

  const resp = await fetch(url, { headers: buildHeaders(settings) });
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`API ${resp.status}: ${text}`);
  }
  return resp.json();
}

/* ---------- core: proxy image fetch ---------- */
/**
 * The background service-worker can fetch any URL listed in host_permissions
 * without CORS restrictions.  We download the image here and return a
 * base-64 data-URI so the content script (running on facebook.com) can
 * build a File object without hitting CORS.
 *
 * @param {string} imageUrl  Cloudinary or Django-media URL
 * @returns {{ success:boolean, dataUrl?:string, mimeType?:string, error?:string }}
 */
async function fetchImageData(imageUrl) {
  try {
    const resp = await fetch(imageUrl);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

    const blob = await resp.blob();
    const mimeType = blob.type || "image/jpeg";

    // Convert blob → base64 via FileReader in an offscreen path
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    return { success: true, dataUrl, mimeType };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/* ---------- core: rate-limit check ---------- */
function checkRateLimit(settings) {
  if (hourlyCount() >= settings.maxListingsPerHour) {
    return {
      allowed: false,
      reason: `Hourly limit reached (${settings.maxListingsPerHour}/hour). Try again later.`,
    };
  }
  if (dailyCount() >= settings.maxListingsPerDay) {
    return {
      allowed: false,
      reason: `Daily limit reached (${settings.maxListingsPerDay}/day). Try again tomorrow.`,
    };
  }
  // Minimum 5 minutes between listings
  const lastTs = listingHistory.filter(withinLastHour).pop();
  if (lastTs && Date.now() - lastTs < 300000) {
    const waitSec = Math.ceil((300000 - (Date.now() - lastTs)) / 1000);
    return {
      allowed: false,
      reason: `Wait ${waitSec}s before next listing (anti-spam).`,
    };
  }
  return { allowed: true };
}

/* ---------- core: start automation ---------- */
async function handleStartAutomation(autoId) {
  const settings = await getSettings();

  // 1. Rate-limit gate
  const rl = checkRateLimit(settings);
  if (!rl.allowed) return { success: false, error: rl.reason };

  // 2. Fetch data from Django
  let autoData;
  try {
    autoData = await fetchAutomobileData(autoId);
  } catch (err) {
    return { success: false, error: `Fetch failed: ${err.message}` };
  }

  // 3. Find or create a Facebook Marketplace tab
  let targetTab;
  const tabs = await chrome.tabs.query({
    url: "https://www.facebook.com/marketplace/*",
  });
  if (tabs.length > 0) {
    targetTab = tabs[0];
    await chrome.tabs.update(targetTab.id, {
      active: true,
      url: FB_MARKETPLACE_CREATE_URL,
    });
    // Wait for navigation
    await new Promise((r) => setTimeout(r, 3000));
  } else {
    targetTab = await chrome.tabs.create({
      url: FB_MARKETPLACE_CREATE_URL,
      active: true,
    });
    await new Promise((r) => setTimeout(r, 4000));
  }

  // 4. Ensure content script is injected (it auto-injects via manifest, but
  //    just in case the tab already existed with an older script):
  try {
    await chrome.scripting.executeScript({
      target: { tabId: targetTab.id },
      files: ["content/content.js"],
    });
  } catch (_) {
    /* already injected */
  }

  // 5. Download all images via background (CORS-safe) and build base64 list
  const imageUrls = autoData.image_download_urls || [];
  const imageDataList = [];
  for (const imgObj of imageUrls) {
    // imgObj = { url, filename, source }
    const result = await fetchImageData(imgObj.url);
    if (result.success) {
      imageDataList.push({
        dataUrl: result.dataUrl,
        mimeType: result.mimeType,
        filename: imgObj.filename,
        source: imgObj.source,
      });
    }
  }

  // 6. Send payload to content script
  const payload = {
    action: "fillForm",
    data: {
      automobile: autoData.automobile,
      marketplace: autoData.marketplace,
      images: imageDataList, // base64 data-URIs
      settings,
    },
  };

  // Retry messaging a few times (content script may need a moment to register)
  let sent = false;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await chrome.tabs.sendMessage(targetTab.id, payload);
      sent = true;
      break;
    } catch (_) {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  if (!sent) {
    return {
      success: false,
      error: "Could not reach content script. Reload the Facebook page and try again.",
    };
  }

  // 7. Record listing timestamp
  listingHistory.push(Date.now());
  await chrome.storage.local.set({ listingHistory });

  return { success: true, tabId: targetTab.id };
}

/* ---------- message listener ---------- */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    case "startAutomation":
      handleStartAutomation(message.automobileId)
        .then(sendResponse)
        .catch((err) => sendResponse({ success: false, error: err.message }));
      return true; // async

    case "getAutomationStatus":
      getSettings().then((settings) => {
        sendResponse({
          isRunning: false, // TODO: track running state
          hourlyCount: hourlyCount(),
          dailyCount: dailyCount(),
          hourlyLimit: settings.maxListingsPerHour,
          dailyLimit: settings.maxListingsPerDay,
          listingHistory: listingHistory.slice(-20),
        });
      });
      return true;

    case "fetchImageData":
      // Content script requests an image proxy (fallback if direct fetch fails)
      fetchImageData(message.url)
        .then(sendResponse)
        .catch((err) =>
          sendResponse({ success: false, error: err.message })
        );
      return true;

    case "progressUpdate":
      // Forward progress to any open popups
      chrome.runtime
        .sendMessage({
          action: "progressUpdate",
          step: message.step,
          detail: message.detail,
        })
        .catch(() => {});
      return false;

    case "automationComplete":
      listingHistory.push(Date.now());
      chrome.storage.local.set({ listingHistory });
      chrome.runtime
        .sendMessage({
          action: "automationComplete",
          result: message.result,
        })
        .catch(() => {});
      return false;

    case "automationError":
      chrome.runtime
        .sendMessage({
          action: "automationError",
          error: message.error,
        })
        .catch(() => {});
      return false;

    case "saveSettings":
      chrome.storage.local
        .set({ settings: message.settings })
        .then(() => sendResponse({ ok: true }));
      return true;

    case "getSettings":
      getSettings().then((s) => sendResponse(s));
      return true;

    default:
      sendResponse({ error: "Unknown action" });
      return false;
  }
});

/* ---------- restore listing history on service-worker wake ---------- */
chrome.storage.local.get("listingHistory", (data) => {
  if (data.listingHistory) listingHistory = data.listingHistory;
});

/* ---------- periodic cleanup of old history (keep last 24 h) ---------- */
chrome.alarms.create("cleanupHistory", { periodInMinutes: 60 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "cleanupHistory") {
    listingHistory = listingHistory.filter(withinLastDay);
    chrome.storage.local.set({ listingHistory });
  }
});?