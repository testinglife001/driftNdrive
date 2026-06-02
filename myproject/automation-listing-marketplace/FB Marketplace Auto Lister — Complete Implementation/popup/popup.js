// ================================================================
// popup.js — UI logic for the extension popup
// ================================================================

const $ = (sel) => document.querySelector(sel);

const autoIdInput = $("#autoIdInput");
const startBtn = $("#startBtn");
const statusBox = $("#statusBox");
const statusText = $("#statusText");
const progressFill = $("#progressFill");
const hourlyInfo = $("#hourlyInfo");
const dailyInfo = $("#dailyInfo");
const logEntries = $("#logEntries");

const settingsInputs = {
  apiBaseUrl: $("#apiBaseUrl"),
  apiToken: $("#apiToken"),
  maxHourly: $("#maxHourly"),
  maxDaily: $("#maxDaily"),
};

/* ---------- logging ---------- */
function addLog(text, type = "info") {
  const entry = document.createElement("div");
  entry.className = `log-entry ${type}`;
  const time = new Date().toLocaleTimeString();
  entry.textContent = `[${time}] ${text}`;
  logEntries.prepend(entry);
}

/* ---------- rate-limit display ---------- */
function refreshStatus() {
  chrome.runtime.sendMessage(
    { action: "getAutomationStatus" },
    (resp) => {
      if (!resp) return;
      hourlyInfo.textContent = `${resp.hourlyCount}/${resp.hourlyLimit} hourly`;
      dailyInfo.textContent = `${resp.dailyCount}/${resp.dailyLimit} daily`;
    }
  );
}

/* ---------- load settings ---------- */
function loadSettings() {
  chrome.runtime.sendMessage({ action: "getSettings" }, (s) => {
    if (!s) return;
    settingsInputs.apiBaseUrl.value = s.apiBaseUrl || "";
    settingsInputs.apiToken.value = s.apiToken || "";
    settingsInputs.maxHourly.value = s.maxListingsPerHour || 3;
    settingsInputs.maxDaily.value = s.maxListingsPerDay || 10;
  });
}

/* ---------- save settings ---------- */
 $("#saveSettingsBtn").addEventListener("click", () => {
  const settings = {
    apiBaseUrl: settingsInputs.apiBaseUrl.value.trim(),
    apiToken: settingsInputs.apiToken.value.trim(),
    maxListingsPerHour: parseInt(settingsInputs.maxHourly.value, 10) || 3,
    maxListingsPerDay: parseInt(settingsInputs.maxDaily.value, 10) || 10,
  };
  chrome.runtime.sendMessage(
    { action: "saveSettings", settings },
    () => {
      const msg = $("#settingsSaved");
      msg.classList.remove("hidden");
      setTimeout(() => msg.classList.add("hidden"), 2000);
      addLog("Settings saved", "success");
    }
  );
});

/* ---------- start automation ---------- */
startBtn.addEventListener("click", async () => {
  const autoId = parseInt(autoIdInput.value, 10);
  if (!autoId) {
    addLog("Enter a valid Automobile ID", "error");
    return;
  }

  startBtn.disabled = true;
  statusBox.classList.remove("hidden");
  statusText.textContent = "Fetching automobile data…";
  progressFill.style.width = "5%";
  addLog(`Starting automation for auto ID ${autoId}`);

  chrome.runtime.sendMessage(
    { action: "startAutomation", automobileId: autoId },
    (resp) => {
      if (chrome.runtime.lastError) {
        addLog("Error: " + chrome.runtime.lastError.message, "error");
        resetUI();
        return;
      }
      if (!resp) {
        addLog("No response from background", "error");
        resetUI();
        return;
      }
      if (!resp.success) {
        addLog("Failed: " + resp.error, "error");
        statusText.textContent = "❌ " + resp.error;
        resetUI();
        return;
      }
      statusText.textContent = "✓ Data sent to Facebook tab — filling form…";
      progressFill.style.width = "20%";
      addLog("Automation started — watch the Facebook tab", "success");
    }
  );
});

function resetUI() {
  startBtn.disabled = false;
}

/* ---------- listen for live progress from background ---------- */
chrome.runtime.onMessage.addListener((message) => {
  if (message.action === "progressUpdate") {
    statusText.textContent = message.detail || message.step;
    // Rough progress mapping
    const steps = {
      injecting: 20,
      captcha_check: 25,
      filling_title: 30,
      filling_price: 35,
      filling_category: 40,
      filling_year: 45,
      filling_location: 50,
      filling_description: 55,
      uploading_images: 65,
      uploading_image: 70,
      image_uploaded: 75,
      all_images_uploaded: 80,
      reviewing: 85,
      submitting: 90,
      submitted: 95,
      done: 100,
    };
    const pct = steps[message.step] || 60;
    progressFill.style.width = pct + "%";
    addLog(message.detail || message.step, "info");
  }

  if (message.action === "automationComplete") {
    statusText.textContent = "✅ Listing created successfully!";
    progressFill.style.width = "100%";
    addLog("Listing complete!", "success");
    resetUI();
    refreshStatus();
  }

  if (message.action === "automationError") {
    statusText.textContent = "❌ " + message.error;
    addLog("Error: " + message.error, "error");
    resetUI();
  }
});

/* ---------- init ---------- */
refreshStatus();
loadSettings();
addLog("Extension ready");