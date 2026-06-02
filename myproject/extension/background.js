// extension/background.js v17.4
// Handles FB Group Blast and Marketplace Automobile automation

const FETCH_IMAGE_TIMEOUT_MS = 15000;

// Group Blast State
const blastState = {
  queue: [],
  running: false,
  opening: false,
  currentTabId: null,
  activeTabIds: [],
  concurrent: false,
};

let blastFocusPumpTimer = null;

function stopBlastFocusPump() {
  if (blastFocusPumpTimer) {
    clearInterval(blastFocusPumpTimer);
    blastFocusPumpTimer = null;
  }
}

function startBlastFocusPump() {
  stopBlastFocusPump();
  let focusIndex = 0;
  blastFocusPumpTimer = setInterval(async () => {
    if (!blastState.running || !blastState.concurrent || blastState.activeTabIds.length === 0) {
      stopBlastFocusPump();
      return;
    }
    const ids = [...blastState.activeTabIds];
    const tabId = ids[focusIndex % ids.length];
    focusIndex += 1;
    try {
      const tab = await chrome.tabs.get(tabId);
      if (tab?.id) {
        await chrome.tabs.update(tab.id, { active: true });
        if (tab.windowId) await chrome.windows.update(tab.windowId, { focused: true });
      }
    } catch (_) {
      blastState.activeTabIds = blastState.activeTabIds.filter((id) => id !== tabId);
      await persistBlastState({ blastComplete: false });
    }
  }, 5000);
}

// Marketplace State
const marketplaceState = {
  running: false,
  currentTabId: null,
};

function normalizeUrls(urls) {
  if (!Array.isArray(urls)) return [];
  const seen = new Set();
  return urls
    .map((u) => String(u || "").trim())
    .filter((u) => /^https?:\/\//i.test(u))
    .filter((u) => {
      let key = u.replace(/[?#].*$/, "").replace(/\/+$/, "").toLowerCase();
      try {
        const parsed = new URL(u);
        const match = parsed.pathname.match(/\/groups\/([^/?#]+)/i);
        key = match?.[1] ? `group:${match[1].toLowerCase()}` : `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "").toLowerCase();
      } catch (_) {}
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

async function getGroupDelayMs() {
  const data = await chrome.storage.local.get(["fb_group_blast_settings"]);
  const fromSettings = Number(data?.fb_group_blast_settings?.groupDelay || 0);
  return Math.max(1000, fromSettings || 8000);
}

async function persistBlastState(extra = {}) {
  await chrome.storage.local.set({
    blastQueue: blastState.queue,
    activeBlastRunning: blastState.running,
    activeBlastTabId: blastState.currentTabId,
    activeBlastTabIds: blastState.activeTabIds,
    blastConcurrent: blastState.concurrent,
    blastQueueRemaining: blastState.queue.length,
    blastComplete: !blastState.running,
    ...extra,
  });
}

async function restoreBlastState() {
  if (blastState.running || blastState.opening) return;
  const stored = await chrome.storage.local.get([
    "blastQueue",
    "activeBlastRunning",
    "activeBlastTabId",
    "activeBlastTabIds",
    "blastConcurrent",
  ]);
  if (!stored.activeBlastRunning) return;
  blastState.queue = normalizeUrls(stored.blastQueue || []);
  blastState.running = true;
  blastState.currentTabId = stored.activeBlastTabId || null;
  blastState.activeTabIds = Array.isArray(stored.activeBlastTabIds) ? stored.activeBlastTabIds : [];
  blastState.concurrent = Boolean(stored.blastConcurrent);
}

// ═══════════════════════════════════════════════════════════════
// GROUP BLAST FUNCTIONS
// ═══════════════════════════════════════════════════════════════

async function openNextBlastTab(delayBeforeOpen = true) {
  if (!blastState.running || blastState.opening) return;
  if (blastState.queue.length === 0) {
    blastState.running = false;
    blastState.currentTabId = null;
    await persistBlastState({
      autoPasteActive: false,
    });
    return;
  }

  blastState.opening = true;
  if (delayBeforeOpen) {
    const delay = await getGroupDelayMs();
    await new Promise((r) => setTimeout(r, delay));
  }

  const nextUrl = blastState.queue.shift();
  try {
    const tab = await chrome.tabs.create({ url: nextUrl, active: true });
    blastState.currentTabId = tab.id;
    await persistBlastState({
      blastComplete: false,
    });
  } finally {
    blastState.opening = false;
  }
}

async function openAllBlastTabs(urls) {
  blastState.opening = true;
  try {
    const createdTabs = [];
    for (let i = 0; i < urls.length; i++) {
      const tab = await chrome.tabs.create({ url: urls[i], active: true });
      if (tab?.id) {
        createdTabs.push(tab.id);
        blastState.activeTabIds = [...createdTabs];
        await persistBlastState({ blastComplete: false });
      }
      await new Promise((r) => setTimeout(r, 900));
    }

    blastState.queue = [];
    blastState.currentTabId = null;
    blastState.activeTabIds = createdTabs;
    blastState.concurrent = true;
    await persistBlastState({
      blastComplete: createdTabs.length === 0,
    });
    if (createdTabs.length > 1) startBlastFocusPump();
  } finally {
    blastState.opening = false;
  }
}

async function startBlast(urls, options = {}) {
  if (blastState.running || blastState.opening) {
    if (!options.force) {
      console.warn("[Blast BG] Start ignored because a group blast is already running.");
      return { ok: false, error: "A group blast is already running." };
    }
    console.warn("[Blast BG] Restarting stale/running blast state.");
    blastState.queue = [];
    blastState.running = false;
    blastState.opening = false;
    blastState.currentTabId = null;
    blastState.activeTabIds = [];
    blastState.concurrent = false;
    stopBlastFocusPump();
  }

  const normalized = normalizeUrls(urls);
  if (normalized.length === 0) {
    await chrome.storage.local.set({
      blastComplete: true,
      activeBlastTabId: null,
      activeBlastRunning: false,
      blastQueue: [],
      activeBlastTabIds: [],
      blastConcurrent: false,
      blastQueueRemaining: 0,
      lastBlastStartError: "No valid Facebook group URLs.",
    });
    return { ok: false, error: "No valid Facebook group URLs." };
  }

  blastState.queue = [...normalized];
  blastState.running = normalized.length > 0;
  blastState.currentTabId = null;
  blastState.activeTabIds = [];
  blastState.concurrent = Boolean(options.concurrent);
  await persistBlastState({
    lastBlastStartError: "",
  });
  if (blastState.concurrent) {
    await openAllBlastTabs(normalized);
  } else {
    await openNextBlastTab(false);
  }
  return {
    ok: true,
    started: normalized.length,
    remaining: blastState.queue.length,
    currentTabId: blastState.currentTabId,
    activeTabIds: blastState.activeTabIds,
    concurrent: blastState.concurrent,
  };
}

async function markBlastTabDone(senderTabId) {
  await restoreBlastState();
  if (blastState.concurrent) {
    if (senderTabId) {
      blastState.activeTabIds = blastState.activeTabIds.filter((id) => id !== senderTabId);
      try {
        await chrome.tabs.remove(senderTabId);
      } catch (_) {}
    }

    if (blastState.activeTabIds.length === 0) {
      if (blastState.opening) {
        await persistBlastState({ blastComplete: false });
        return;
      }
      blastState.running = false;
      blastState.currentTabId = null;
      blastState.concurrent = false;
      stopBlastFocusPump();
      await persistBlastState({ autoPasteActive: false });
      return;
    }

    await persistBlastState({ blastComplete: false });
    return;
  }

  if (blastState.currentTabId && senderTabId && senderTabId !== blastState.currentTabId) {
    console.warn("[Blast BG] Ignoring completion from inactive tab", { senderTabId, currentTabId: blastState.currentTabId });
    return;
  }
  if (senderTabId && senderTabId === blastState.currentTabId) {
    try {
      await chrome.tabs.remove(senderTabId);
    } catch (_) {}
    blastState.currentTabId = null;
    await persistBlastState({ blastComplete: false });
  }
  await openNextBlastTab(true);
}

// ═══════════════════════════════════════════════════════════════
// MARKETPLACE FUNCTIONS
// ═══════════════════════════════════════════════════════

async function startMarketplaceAutofill(automobileId) {
  if (marketplaceState.running) {
    return { ok: false, error: "Marketplace automation already running" };
  }

  // Get API endpoint from settings
  const data = await chrome.storage.local.get(["fb_group_blast_settings"]);
  const apiEndpoint = data?.fb_group_blast_settings?.apiEndpoint || "http://127.0.0.1:8000";

  try {
    // Fetch automobile data from Django
    const response = await fetch(`${apiEndpoint}/api/automobile/${automobileId}/marketplace-blast/`);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const vehicleData = await response.json();
    
    // Store vehicle data for content script
    await chrome.storage.local.set({
      mpAutoActive: true,
      mpVehicleData: vehicleData,
      mpSessionId: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      mpSessionExpiresAt: Date.now() + 30 * 60 * 1000, // 30 minutes
      mpAutoPublish: true,
    });

    marketplaceState.running = true;
    
    // Open Marketplace create vehicle page
    const tab = await chrome.tabs.create({
      url: "https://www.facebook.com/marketplace/create/vehicle/",
      active: true
    });
    marketplaceState.currentTabId = tab.id;

    return { ok: true, vehicleData };
  } catch (error) {
    return { ok: false, error: error?.message || "Failed to fetch automobile data" };
  }
}

async function stopMarketplaceAutofill() {
  marketplaceState.running = false;
  marketplaceState.currentTabId = null;
  await chrome.storage.local.set({
    mpAutoActive: false,
  });
}

// ═══════════════════════════════════════════════════════════════
// IMAGE FETCHING
// ═══════════════════════════════════════════════════════════════

async function fetchImageBytes(url) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_IMAGE_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const contentType = response.headers.get("content-type") || "image/jpeg";
    const buffer = await response.arrayBuffer();
    return {
      ok: true,
      contentType,
      buffer: Array.from(new Uint8Array(buffer)),
    };
  } catch (error) {
    return { ok: false, error: error?.message || "Image fetch failed" };
  } finally {
    clearTimeout(timeoutId);
  }
}

// ═══════════════════════════════════════════════════════════════
// MESSAGE LISTENERS
// ═══════════════════════════════════════════════════════════════

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message?.type) return;

  if (message.type === "FOCUS_THIS_TAB") {
    const tabId = sender?.tab?.id || null;
    const windowId = sender?.tab?.windowId || null;
    Promise.resolve()
      .then(async () => {
        if (tabId) await chrome.tabs.update(tabId, { active: true });
        if (windowId) await chrome.windows.update(windowId, { focused: true });
        return { ok: true, tabId, windowId };
      })
      .then(sendResponse)
      .catch((e) => sendResponse({ ok: false, error: e?.message || "Failed to focus tab" }));
    return true;
  }

  // Fetch image for marketplace upload
  if (message.type === "FETCH_IMAGE") {
    fetchImageBytes(message.url).then(sendResponse);
    return true;
  }

  // Start group blast
  if (message.type === "START_BLAST") {
    startBlast(message.urls || [], { force: Boolean(message.force), concurrent: Boolean(message.concurrent) })
      .then((result) => sendResponse(result))
      .catch((e) => sendResponse({ ok: false, error: e?.message || "Failed to start blast" }));
    return true;
  }

  if (message.type === "IS_ACTIVE_BLAST_TAB") {
    const senderTabId = sender?.tab?.id || null;
    chrome.storage.local.get(["activeBlastTabId", "activeBlastTabIds", "blastConcurrent"]).then((stored) => {
      if (stored?.blastConcurrent) {
        const activeIds = Array.isArray(stored.activeBlastTabIds) ? stored.activeBlastTabIds : [];
        const allowed = !activeIds.length || activeIds.includes(senderTabId);
        sendResponse({ ok: true, allowed, activeTabIds: activeIds, senderTabId, concurrent: true });
        return;
      }
      const activeTabId = blastState.currentTabId || stored?.activeBlastTabId || null;
      const allowed = !activeTabId || senderTabId === activeTabId;
      sendResponse({ ok: true, allowed, currentTabId: activeTabId, senderTabId });
    }).catch(() => {
      const allowed = !blastState.currentTabId || senderTabId === blastState.currentTabId;
      sendResponse({ ok: true, allowed, currentTabId: blastState.currentTabId, senderTabId });
    });
    return true;
  }

  // Group tab complete
  if (message.type === "TAB_COMPLETE" || message.type === "BLAST_GROUP_DONE") {
    markBlastTabDone(sender?.tab?.id || message.tabId || null)
      .then(() => sendResponse({ ok: true }))
      .catch((e) => sendResponse({ ok: false, error: e?.message || "Failed to process completion" }));
    return true;
  }

  // Start marketplace autofill
  if (message.type === "START_MARKETPLACE_AUTOFILL") {
    startMarketplaceAutofill(message.automobileId)
      .then((result) => sendResponse(result))
      .catch((e) => sendResponse({ ok: false, error: e?.message || "Failed" }));
    return true;
  }

  // Stop marketplace autofill
  if (message.type === "STOP_MARKETPLACE_AUTOFILL") {
    stopMarketplaceAutofill()
      .then(() => sendResponse({ ok: true }))
      .catch((e) => sendResponse({ ok: false, error: e?.message || "Failed" }));
    return true;
  }

  // Get marketplace status
  if (message.type === "GET_MARKETPLACE_STATUS") {
    sendResponse({ 
      running: marketplaceState.running,
      currentTabId: marketplaceState.currentTabId 
    });
    return true;
  }
});

// Clear old logs daily
chrome.alarms.create("clearOldLogs", { periodInMinutes: 1440 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== "clearOldLogs") return;
  chrome.storage.local.get(null, (items) => {
    const now = Date.now();
    Object.keys(items).forEach((key) => {
      const entry = items[key];
      if (key.startsWith("log_") && entry?.timestamp && now - entry.timestamp > 86400000) {
        chrome.storage.local.remove(key);
      }
    });
  });
});
