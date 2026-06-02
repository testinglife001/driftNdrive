// background/background.js

const DJANGO_API_BASE = "https://your-django-app-domain.com";
const FB_MARKETPLACE_URL = "https://www.facebook.com/marketplace";

// Store the authentication token
let authToken = null;

// Rate limiter state
const rateLimiter = {
  lastActionTime: 0,
  minIntervalMs: 8000,  // 8 seconds minimum between actions
  dailyCount: 0,
  dailyLimit: 25,       // Conservative daily listing limit
  dailyResetDate: new Date().toDateString(),
};

// Load persisted state on startup
chrome.storage.local.get(
  ["authToken", "rateLimiterState"],
  (result) => {
    if (result.authToken) authToken = result.authToken;
    if (result.rateLimiterState) {
      Object.assign(rateLimiter, result.rateLimiterState);
    }
  }
);

// Listen for messages from popup and content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case "LOGIN":
      handleLogin(message.username, message.password)
        .then(sendResponse)
        .catch((err) => sendResponse({ error: err.message }));
      return true; // async response

    case "LOGOUT":
      authToken = null;
      chrome.storage.local.remove("authToken");
      sendResponse({ success: true });
      break;

    case "GET_AUTH_STATUS":
      sendResponse({ isAuthenticated: !!authToken });
      break;

    case "FETCH_AUTOMOBILE":
      fetchAutomobile(message.automobileId)
        .then(sendResponse)
        .catch((err) => sendResponse({ error: err.message }));
      return true;

    case "FETCH_AUTOMOBILE_LIST":
      fetchAutomobileList()
        .then(sendResponse)
        .catch((err) => sendResponse({ error: err.message }));
      return true;

    case "PROXY_IMAGE":
      proxyImage(message.imageUrl)
        .then(sendResponse)
        .catch((err) => sendResponse({ error: err.message }));
      return true;

    case "CHECK_RATE_LIMIT":
      sendResponse({ canProceed: checkRateLimit(), ...rateLimiter });
      break;

    case "RECORD_ACTION":
      recordAction();
      sendResponse({ success: true });
      break;

    case "START_LISTING":
      startListingFlow(message.automobileId)
        .then(sendResponse)
        .catch((err) => sendResponse({ error: err.message }));
      return true;

    default:
      break;
  }
});

async function handleLogin(username, password) {
  const resp = await fetch(`${DJANGO_API_BASE}/api/extension-auth/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });

  if (!resp.ok) {
    const data = await resp.json();
    throw new Error(data.error || "Login failed");
  }

  const data = await resp.json();
  authToken = data.token;
  await chrome.storage.local.set({ authToken });
  return { success: true, token: authToken };
}

async function fetchAutomobile(id) {
  if (!authToken) throw new Error("Not authenticated");

  const resp = await fetch(
    `${DJANGO_API_BASE}/api/automobiles/${id}/export/`,
    {
      headers: { Authorization: `Token ${authToken}` },
    }
  );

  if (!resp.ok) {
    if (resp.status === 401) {
      authToken = null;
      chrome.storage.local.remove("authToken");
      throw new Error("Session expired. Please log in again.");
    }
    throw new Error(`Failed to fetch automobile: ${resp.status}`);
  }

  return await resp.json();
}

async function fetchAutomobileList() {
  if (!authToken) throw new Error("Not authenticated");

  const resp = await fetch(`${DJANGO_API_BASE}/api/automobiles/export/`, {
    headers: { Authorization: `Token ${authToken}` },
  });

  if (!resp.ok) throw new Error(`Failed to fetch list: ${resp.status}`);
  return await resp.json();
}

async function proxyImage(imageUrl) {
  if (!authToken) throw new Error("Not authenticated");

  // Fetch through Django proxy to avoid CORS
  const proxyUrl = `${DJANGO_API_BASE}/api/proxy-image/?url=${encodeURIComponent(imageUrl)}`;
  const resp = await fetch(proxyUrl, {
    headers: { Authorization: `Token ${authToken}` },
  });

  if (!resp.ok) throw new Error(`Failed to proxy image: ${resp.status}`);

  const blob = await resp.blob();
  // Return as base64 for transfer to content script
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}

function checkRateLimit() {
  const now = Date.now();

  // Reset daily count if new day
  const today = new Date().toDateString();
  if (rateLimiter.dailyResetDate !== today) {
    rateLimiter.dailyCount = 0;
    rateLimiter.dailyResetDate = today;
    persistRateLimiter();
  }

  if (rateLimiter.dailyCount >= rateLimiter.dailyLimit) {
    return false;
  }

  if (now - rateLimiter.lastActionTime < rateLimiter.minIntervalMs) {
    return false;
  }

  return true;
}

function recordAction() {
  rateLimiter.lastActionTime = Date.now();
  rateLimiter.dailyCount += 1;
  persistRateLimiter();
}

function persistRateLimiter() {
  chrome.storage.local.set({ rateLimiterState: rateLimiter });
}

async function startListingFlow(automobileId) {
  if (!checkRateLimit()) {
    throw new Error(
      "Rate limit reached. Please wait before creating another listing."
    );
  }

  // Fetch the automobile data
  const autoData = await fetchAutomobile(automobileId);

  // Store it so the content script can pick it up
  await chrome.storage.local.set({
    pendingListing: autoData,
    listingInProgress: true,
  });

  // Open Facebook Marketplace create listing page
  const tab = await chrome.tabs.create({
    url: `${FB_MARKETPLACE_URL}/create`,
    active: true,
  });

  return { success: true, tabId: tab.id };
}

// Alarm for rate limiter reset
chrome.alarms.create("rateLimitReset", { periodInMinutes: 60 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "rateLimitReset") {
    const today = new Date().toDateString();
    if (rateLimiter.dailyResetDate !== today) {
      rateLimiter.dailyCount = 0;
      rateLimiter.dailyResetDate = today;
      persistRateLimiter();
    }
  }
});