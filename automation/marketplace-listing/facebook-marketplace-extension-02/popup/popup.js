// =========================================================================
// POPUP SCRIPT — Handles user interactions, communicates with background.js
// =========================================================================

// ── DOM References ───────────────────────────────────────────────────────
const autoIdInput = document.getElementById("auto-id-input");
const fetchBtn = document.getElementById("fetch-btn");
const startBtn = document.getElementById("start-btn");
const resumeBtn = document.getElementById("resume-btn");
const cancelBtn = document.getElementById("cancel-btn");
const statusBar = document.getElementById("status-bar");
const statusDot = document.getElementById("status-dot");
const statusText = document.getElementById("status-text");
const listingsCount = document.getElementById("listings-count");
const maxListingsEl = document.getElementById("max-listings");
const progressFill = document.getElementById("progress-fill");
const previewSection = document.getElementById("preview-section");
const errorDisplay = document.getElementById("error-display");
const logArea = document.getElementById("log-area");
const saveSettingsBtn = document.getElementById("save-settings-btn");

// Settings inputs
const apiBaseInput = document.getElementById("api-base-input");
const maxListingsInput = document.getElementById("max-listings-input");
const typingSpeedInput = document.getElementById("typing-speed-input");
const delayMinInput = document.getElementById("delay-min-input");
const delayMaxInput = document.getElementById("delay-max-input");

// ── State ────────────────────────────────────────────────────────────────
let previewData = null;

// ── Logging ──────────────────────────────────────────────────────────────
function log(message, type = "") {
  const entry = document.createElement("div");
  entry.className = `log-entry ${type ? "log-" + type : ""}`;
  const time = new Date().toLocaleTimeString();
  entry.innerHTML = `<span class="log-time">[${time}]</span> ${message}`;
  logArea.appendChild(entry);
  logArea.scrollTop = logArea.scrollHeight;
}

// ── UI Updates ───────────────────────────────────────────────────────────
function updateStatus(status, text) {
  statusBar.className = `status-bar status-${status}`;
  statusText.textContent = text;
}

function showError(message) {
  errorDisplay.textContent = message;
  errorDisplay.classList.remove("hidden");
}

function hideError() {
  errorDisplay.classList.add("hidden");
}

function updateRateLimitDisplay(count, max) {
  listingsCount.textContent = count;
  maxListingsEl.textContent = max;
  const pct = Math.min((count / max) * 100, 100);
  progressFill.style.width = `${pct}%`;
  if (pct >= 80) {
    progressFill.style.background = "var(--danger)";
  } else if (pct >= 50) {
    progressFill.style.background = "var(--warning)";
  } else {
    progressFill.style.background = "var(--primary)";
  }
}

// ── Load Settings ────────────────────────────────────────────────────────
async function loadSettings() {
  const data = await chrome.storage.local.get([
    "apiBase", "maxListingsPerHour", "typingSpeed", "delayMin", "delayMax",
  ]);
  if (data.apiBase) apiBaseInput.value = data.apiBase;
  if (data.maxListingsPerHour) maxListingsInput.value = data.maxListingsPerHour;
  if (data.typingSpeed) typingSpeedInput.value = data.typingSpeed;
  if (data.delayMin) delayMinInput.value = data.delayMin;
  if (data.delayMax) delayMaxInput.value = data.delayMax;
}

async function saveSettings() {
  await chrome.storage.local.set({
    apiBase: apiBaseInput.value,
    maxListingsPerHour: parseInt(maxListingsInput.value, 10),
    typingSpeed: parseInt(typingSpeedInput.value, 10),
    delayMin: parseInt(delayMinInput.value, 10),
    delayMax: parseInt(delayMaxInput.value, 10),
  });
  log("Settings saved.", "success");
}

// ── Fetch Status from Background ─────────────────────────────────────────
async function refreshStatus() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "GET_STATUS" }, (response) => {
      if (chrome.runtime.lastError) {
        resolve(null);
        return;
      }
      if (response) {
        updateStatus(response.status, getStatusText(response.status));
        updateRateLimitDisplay(response.listingsThisHour, response.maxListingsPerHour);

        // Show/hide resume button based on status
        if (response.status === "captcha_paused") {
          resumeBtn.classList.remove("hidden");
        } else {
          resumeBtn.classList.add("hidden");
        }

        if (response.status === "running") {
          cancelBtn.classList.remove("hidden");
          startBtn.disabled = true;
        } else {
          cancelBtn.classList.add("hidden");
        }
      }
      resolve(response);
    });
  });
}

function getStatusText(status) {
  switch (status) {
    case "idle": return "Ready";
    case "running": return "Automating...";
    case "completed": return "Listing Created!";
    case "error": return "Error Occurred";
    case "captcha_paused": return "CAPTCHA — Action Required";
    default: return "Ready";
  }
}

// ── Fetch Preview Data ───────────────────────────────────────────────────
async function fetchPreview() {
  const autoId = autoIdInput.value.trim();
  if (!autoId) {
    showError("Please enter an automobile ID.");
    return;
  }

  hideError();
  fetchBtn.disabled = true;
  fetchBtn.innerHTML = "&#8987;";
  log(`Fetching data for automobile #${autoId}...`, "info");

  try {
    // Get the API base URL from settings
    const data = await chrome.storage.local.get("apiBase");
    const apiBase = data.apiBase || "http://localhost:8000";

    const response = await fetch(`${apiBase}/api/automobile/${autoId}/marketplace-data/`);
    if (!response.ok) {
      throw new Error(`API returned ${response.status}`);
    }

    previewData = await response.json();

    // Update preview UI
    document.getElementById("preview-title").textContent = previewData.title || "—";
    document.getElementById("preview-year").textContent = previewData.year || "—";
    document.getElementById("preview-make").textContent = previewData.make || "—";
    document.getElementById("preview-model").textContent = previewData.model || "—";
    document.getElementById("preview-price").textContent = previewData.price ? `$${previewData.price.toLocaleString()}` : "—";
    document.getElementById("preview-images").textContent = `${(previewData.images || []).length} images`;

    previewSection.classList.remove("hidden");
    startBtn.disabled = false;
    log(`Data loaded: ${previewData.title}`, "success");
  } catch (error) {
    showError(`Failed to fetch: ${error.message}`);
    log(`Fetch error: ${error.message}`, "error");
    startBtn.disabled = true;
  } finally {
    fetchBtn.disabled = false;
    fetchBtn.innerHTML = "&#128269;";
  }
}

// ── Start Automation ─────────────────────────────────────────────────────
async function startAutomation() {
  const autoId = autoIdInput.value.trim();
  if (!autoId) {
    showError("Please enter an automobile ID.");
    return;
  }

  hideError();
  startBtn.disabled = true;
  updateStatus("running", "Starting automation...");
  log(`Starting automation for automobile #${autoId}...`, "info");

  chrome.runtime.sendMessage(
    { type: "START_LISTING", autoId: parseInt(autoId, 10) },
    (response) => {
      if (chrome.runtime.lastError) {
        showError(`Communication error: ${chrome.runtime.lastError.message}`);
        updateStatus("error", "Error");
        startBtn.disabled = false;
        return;
      }
      if (response && response.success) {
        log(response.message, "success");
        cancelBtn.classList.remove("hidden");
      } else {
        const errMsg = response?.error || "Unknown error";
        showError(errMsg);
        log(`Error: ${errMsg}`, "error");
        updateStatus("error", "Error");
        startBtn.disabled = false;
      }
    }
  );
}

// ── Resume After CAPTCHA ─────────────────────────────────────────────────
function resumeAfterCaptcha() {
  const autoId = autoIdInput.value.trim();
  if (!autoId) {
    showError("No automobile ID. Enter the ID and try again.");
    return;
  }

  hideError();
  log("Resuming after CAPTCHA...", "warning");

  chrome.runtime.sendMessage(
    { type: "RESUME_AFTER_CAPTCHA", autoId: parseInt(autoId, 10) },
    (response) => {
      if (response && response.success) {
        log("Resumed successfully.", "success");
        resumeBtn.classList.add("hidden");
      } else {
        showError(response?.error || "Resume failed.");
      }
    }
  );
}

// ── Cancel Automation ────────────────────────────────────────────────────
function cancelAutomation() {
  chrome.storage.local.set({ automationStatus: "idle", pendingAutoId: null });
  updateStatus("idle", "Cancelled");
  cancelBtn.classList.add("hidden");
  startBtn.disabled = false;
  log("Automation cancelled by user.", "warning");

  // Tell content script to stop
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, { type: "CANCEL_AUTOMATION" }).catch(() => {});
    }
  });
}

// ── Event Listeners ──────────────────────────────────────────────────────
fetchBtn.addEventListener("click", fetchPreview);
startBtn.addEventListener("click", startAutomation);
resumeBtn.addEventListener("click", resumeAfterCaptcha);
cancelBtn.addEventListener("click", cancelAutomation);
saveSettingsBtn.addEventListener("click", saveSettings);

autoIdInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") fetchPreview();
});

// ── Initialization ───────────────────────────────────────────────────────
(async function init() {
  await loadSettings();
  await refreshStatus();
  log("Extension loaded. Enter an automobile ID to begin.", "info");
})();