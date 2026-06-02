// =========================================================================
// BACKGROUND SERVICE WORKER — Manifest V3
// Handles: API data fetching, image downloading, tab management,
//          rate limiting, message routing between popup ↔ content script
// =========================================================================

// ── Configuration ────────────────────────────────────────────────────────
const DJANGO_API_BASE = "http://localhost:8000"; // Change to your production URL
const FB_MARKETPLACE_URL = "https://www.facebook.com/marketplace/create/vehicle";
const MAX_LISTINGS_PER_HOUR = 5; // Respect Facebook's anti-spam limits
const IMAGE_FETCH_TIMEOUT = 15000; // 15s timeout per image download

// ── State (persisted in chrome.storage.local) ────────────────────────────
// We track submission timestamps for rate-limiting.
// Schema: { listingTimestamps: [number], pendingAutoId: number|null }

// ── Utility: Sleep ───────────────────────────────────────────────────────
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ── Rate Limiter ─────────────────────────────────────────────────────────
// Returns true if we are allowed to submit another listing.
async function checkRateLimit() {
  const data = await chrome.storage.local.get("listingTimestamps");
  const timestamps = data.listingTimestamps || [];
  const oneHourAgo = Date.now() - 60 * 60 * 1000;
  // Filter to only timestamps within the last hour
  const recent = timestamps.filter(ts => ts > oneHourAgo);
  await chrome.storage.local.set({ listingTimestamps: recent });
  return recent.length < MAX_LISTINGS_PER_HOUR;
}

// Record that a listing was just submitted
async function recordListingSubmission() {
  const data = await chrome.storage.local.get("listingTimestamps");
  const timestamps = data.listingTimestamps || [];
  timestamps.push(Date.now());
  await chrome.storage.local.set({ listingTimestamps: timestamps });
}

// ── Fetch Automobile Data from Django API ─────────────────────────────────
// Uses the dedicated marketplace-data endpoint (see Django modifications below).
async function fetchAutomobileData(autoId) {
  const url = `${DJANGO_API_BASE}/api/automobile/${autoId}/marketplace-data/`;
  console.log(`[BG] Fetching automobile data from: ${url}`);

  const response = await fetch(url, {
    method: "GET",
    headers: { "Accept": "application/json" },
  });

  if (!response.ok) {
    throw new Error(`API returned ${response.status}: ${response.statusText}`);
  }

  const data = await response.json();
  console.log("[BG] Automobile data received:", data);
  return data;
}

// ── Download Image as Base64 ─────────────────────────────────────────────
// The background service worker has no CORS restrictions, so we can fetch
// from Cloudinary, Django media, or any other URL directly.
async function downloadImageAsBase64(imageUrl) {
  console.log(`[BG] Downloading image: ${imageUrl}`);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), IMAGE_FETCH_TIMEOUT);

  try {
    const response = await fetch(imageUrl, {
      signal: controller.signal,
      mode: "cors",
    });

    if (!response.ok) {
      throw new Error(`Image fetch returned ${response.status}`);
    }

    const blob = await response.blob();

    // Convert blob to base64 string
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result); // "data:image/jpeg;base64,..."
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

// ── Download All Images for an Automobile ─────────────────────────────────
// Tries three sources in order for each image:
//   1. Cloudinary URL (primary)
//   2. Django media URL (fallback)
//   3. Base64 string from API response (last resort)
async function downloadAllImages(automobileData) {
  const imageResults = []; // Array of { base64, filename, label }

  for (const img of automobileData.images) {
    let base64 = null;

    // Strategy 1: Try Cloudinary URL
    if (img.cloudinary_url) {
      try {
        base64 = await downloadImageAsBase64(img.cloudinary_url);
        console.log(`[BG] Downloaded from Cloudinary: ${img.label}`);
      } catch (e) {
        console.warn(`[BG] Cloudinary download failed for ${img.label}:`, e.message);
      }
    }

    // Strategy 2: Try Django media URL
    if (!base64 && img.media_url) {
      try {
        const fullMediaUrl = `${DJANGO_API_BASE}${img.media_url}`;
        base64 = await downloadImageAsBase64(fullMediaUrl);
        console.log(`[BG] Downloaded from Django media: ${img.label}`);
      } catch (e) {
        console.warn(`[BG] Django media download failed for ${img.label}:`, e.message);
      }
    }

    // Strategy 3: Use base64 from API response directly
    if (!base64 && img.base64) {
      base64 = img.base64;
      console.log(`[BG] Using pre-encoded base64 for: ${img.label}`);
    }

    if (base64) {
      imageResults.push({
        base64,
        filename: img.filename || `${img.label.replace(/\s+/g, "_")}.jpg`,
        label: img.label,
        mimeType: base64.match(/data:(.*?);/)?.[1] || "image/jpeg",
      });
    } else {
      console.error(`[BG] All download strategies failed for: ${img.label}`);
    }
  }

  return imageResults;
}

// ── Send Data to Content Script ──────────────────────────────────────────
async function sendDataToContentScript(tabId, payload) {
  // Retry a few times — the content script might not be ready immediately
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      await chrome.tabs.sendMessage(tabId, {
        type: "START_AUTOMATION",
        data: payload,
      });
      console.log("[BG] Data sent to content script successfully.");
      return;
    } catch (e) {
      console.log(`[BG] Content script not ready, retrying in 1s... (attempt ${attempt + 1})`);
      await sleep(1000);
    }
  }
  throw new Error("Content script never became ready.");
}

// ── Open Facebook Marketplace Tab ────────────────────────────────────────
async function openMarketplaceTab() {
  // Check if a Marketplace tab is already open
  const tabs = await chrome.tabs.query({ url: "https://www.facebook.com/marketplace/*" });

  if (tabs.length > 0) {
    // Focus the existing tab
    await chrome.tabs.update(tabs[0].id, {
      active: true,
      url: FB_MARKETPLACE_URL, // Navigate to create page
    });
    return tabs[0].id;
  }

  // Create a new tab
  const tab = await chrome.tabs.create({ url: FB_MARKETPLACE_URL, active: true });
  return tab.id;
}

// ── Main Orchestration ───────────────────────────────────────────────────
async function orchestrateListing(autoId) {
  try {
    // Step 1: Rate limit check
    const allowed = await checkRateLimit();
    if (!allowed) {
      return {
        success: false,
        error: `Rate limit reached. Maximum ${MAX_LISTINGS_PER_HOUR} listings per hour. Please wait.`,
      };
    }

    // Step 2: Fetch automobile data from Django
    const automobileData = await fetchAutomobileData(autoId);

    // Step 3: Download all images as base64
    const images = await downloadAllImages(automobileData);

    if (images.length === 0) {
      return {
        success: false,
        error: "No images could be downloaded. Check your Cloudinary URLs and Django media configuration.",
      };
    }

    // Step 4: Prepare the payload for the content script
    const payload = {
      autoId: autoId,
      title: automobileData.title,
      price: automobileData.price,
      category: automobileData.category,
      year: automobileData.year,
      make: automobileData.make,
      model: automobileData.model,
      color: automobileData.color,
      interior: automobileData.interior,
      exterior: automobileData.exterior,
      engineType: automobileData.engine_type,
      fuelType: automobileData.fuel_type,
      description: automobileData.description,
      tags: automobileData.tags,
      location: automobileData.location,
      images: images, // Array of { base64, filename, label, mimeType }
    };

    // Step 5: Open or navigate to Facebook Marketplace
    const tabId = await openMarketplaceTab();

    // Step 6: Wait for the page to load, then send data to content script
    await sleep(3000); // Give the page time to load
    await sendDataToContentScript(tabId, payload);

    // Step 7: Record the pending auto ID for state tracking
    await chrome.storage.local.set({ pendingAutoId: autoId, automationStatus: "running" });

    return { success: true, message: "Automation started. Watch the Facebook tab." };
  } catch (error) {
    console.error("[BG] Orchestration error:", error);
    return { success: false, error: error.message };
  }
}

// ── Message Listener ─────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "START_LISTING") {
    // Message from popup — start the automation
    orchestrateListing(message.autoId).then(result => {
      sendResponse(result);
    });
    return true; // Keep the message channel open for async response
  }

  if (message.type === "AUTOMATION_COMPLETE") {
    // Message from content script — listing was submitted
    recordListingSubmission();
    chrome.storage.local.set({ automationStatus: "completed", pendingAutoId: null });
    console.log("[BG] Automation completed and rate limit updated.");
    // Notify the user
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "AutoMarket Lister",
      message: "Facebook Marketplace listing created successfully!",
    });
    sendResponse({ acknowledged: true });
    return true;
  }

  if (message.type === "AUTOMATION_ERROR") {
    // Message from content script — an error occurred
    chrome.storage.local.set({ automationStatus: "error", lastError: message.error });
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "AutoMarket Lister — Error",
      message: message.error,
    });
    sendResponse({ acknowledged: true });
    return true;
  }

  if (message.type === "CAPTCHA_DETECTED") {
    // Content script detected a CAPTCHA — pause and notify
    chrome.storage.local.set({ automationStatus: "captcha_paused" });
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "CAPTCHA Detected!",
      message: "Please solve the CAPTCHA on Facebook, then resume from the extension popup.",
    });
    sendResponse({ acknowledged: true });
    return true;
  }

  if (message.type === "GET_STATUS") {
    // Popup is asking for the current status
    chrome.storage.local.get(
      ["automationStatus", "pendingAutoId", "lastError", "listingTimestamps"],
      (data) => {
        const timestamps = data.listingTimestamps || [];
        const oneHourAgo = Date.now() - 60 * 60 * 1000;
        const recentCount = timestamps.filter(ts => ts > oneHourAgo).length;
        sendResponse({
          status: data.automationStatus || "idle",
          pendingAutoId: data.pendingAutoId,
          lastError: data.lastError,
          listingsThisHour: recentCount,
          maxListingsPerHour: MAX_LISTINGS_PER_HOUR,
        });
      }
    );
    return true;
  }

  if (message.type === "RESUME_AFTER_CAPTCHA") {
    // User solved CAPTCHA and wants to resume
    chrome.storage.local.set({ automationStatus: "running" });
    // Re-send the pending data to the content script
    const autoId = message.autoId;
    if (autoId) {
      orchestrateListing(autoId).then(result => sendResponse(result));
    } else {
      sendResponse({ success: false, error: "No pending automobile ID." });
    }
    return true;
  }
});

// ── Alarm-based rate limit cleanup ───────────────────────────────────────
// Periodically clean up old timestamps so storage doesn't grow unbounded.
chrome.alarms.create("cleanupRateLimits", { periodInMinutes: 60 });
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "cleanupRateLimits") {
    const data = await chrome.storage.local.get("listingTimestamps");
    const timestamps = data.listingTimestamps || [];
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const recent = timestamps.filter(ts => ts > oneHourAgo);
    await chrome.storage.local.set({ listingTimestamps: recent });
  }
});

console.log("[BG] AutoMarket Lister background service worker loaded.");