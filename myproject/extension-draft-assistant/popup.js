/**
 * FB Group Draft Assistant - Popup Script
 * Dashboard for controlling the draft assistant and viewing stats.
 */

class PopupController {
  constructor() {
    this.isRunning = false;
    this.currentDraft = null;
    this.init();
  }

  async init() {
    await this.loadSettings();
    await this.updateStatus();
    this.setupEventListeners();
    this.startStatusPolling();
  }

  setupEventListeners() {
    document.getElementById("btnStart").onclick = () => this.startAssistant();
    document.getElementById("btnStop").onclick = () => this.stopAssistant();
    document.getElementById("btnFetch").onclick = () => this.fetchNextDraft();
    document.getElementById("apiBase").onchange = (e) => this.saveSetting("apiBase", e.target.value);
  }

  async loadSettings() {
    const data = await chrome.storage.local.get(["apiBase", "stats"]);
    if (data.apiBase) {
      document.getElementById("apiBase").value = data.apiBase;
    }
    if (data.stats) {
      this.updateStatsDisplay(data.stats);
    }
  }

  async saveSetting(key, value) {
    await chrome.storage.local.set({ [key]: value });
    this.log(`Setting saved: ${key}`);
  }

  async startAssistant() {
    try {
      const response = await chrome.runtime.sendMessage({ type: "START_ASSISTANT" });
      if (response.success) {
        this.isRunning = true;
        this.updateUIState();
        this.log("Assistant started");
      }
    } catch (error) {
      this.log("Error starting assistant: " + error.message, true);
    }
  }

  async stopAssistant() {
    try {
      const response = await chrome.runtime.sendMessage({ type: "STOP_ASSISTANT" });
      if (response.success) {
        this.isRunning = false;
        this.updateUIState();
        this.log("Assistant stopped");
      }
    } catch (error) {
      this.log("Error stopping assistant: " + error.message, true);
    }
  }

  async fetchNextDraft() {
    this.log("Fetching next draft...");
    try {
      const response = await chrome.runtime.sendMessage({ type: "FETCH_NEXT_NOW" });
      if (response.draft) {
        this.currentDraft = response.draft;
        this.updateDraftDisplay(response.draft);
        this.log(`Draft fetched: ${response.draft.car_title} -> ${response.draft.group_name}`);
      } else {
        this.log("No drafts available");
      }
    } catch (error) {
      this.log("Error fetching draft: " + error.message, true);
    }
  }

  async updateStatus() {
    try {
      const response = await chrome.runtime.sendMessage({ type: "GET_STATUS" });
      this.isRunning = response.isRunning;
      this.currentDraft = response.currentDraft;
      this.updateUIState();
      if (this.currentDraft) {
        this.updateDraftDisplay(this.currentDraft);
      }
    } catch (error) {
      console.log("Status update failed:", error);
    }
  }

  updateUIState() {
    const btnStart = document.getElementById("btnStart");
    const btnStop = document.getElementById("btnStop");
    const statusDot = document.getElementById("statusDot");
    const statusText = document.getElementById("statusText");

    if (this.isRunning) {
      btnStart.style.display = "none";
      btnStop.style.display = "block";
      statusDot.className = "status-dot active";
      statusText.textContent = "Running";
    } else {
      btnStart.style.display = "block";
      btnStop.style.display = "none";
      statusDot.className = "status-dot inactive";
      statusText.textContent = "Stopped";
    }
  }

  updateDraftDisplay(draft) {
    const draftSection = document.getElementById("currentDraft");
    draftSection.style.display = "block";
    document.getElementById("draftCar").textContent = draft.car_title || "-";
    document.getElementById("draftGroup").textContent = draft.group_name || "-";
    document.getElementById("draftStatus").textContent = draft.status || "-";
  }

  updateStatsDisplay(stats) {
    document.getElementById("postedCount").textContent = stats.posted || 0;
    document.getElementById("skippedCount").textContent = stats.skipped || 0;
    document.getElementById("remainingCount").textContent = stats.remaining || "-";
  }

  log(message, isError = false) {
    const container = document.getElementById("logContainer");
    const entry = document.createElement("p");
    entry.className = `log-entry ${isError ? "log-error" : ""}`;
    entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    container.insertBefore(entry, container.firstChild);
    
    // Keep only last 20 entries
    while (container.children.length > 20) {
      container.removeChild(container.lastChild);
    }
  }

  startStatusPolling() {
    setInterval(() => this.updateStatus(), 5000);
  }
}

// Initialize popup
document.addEventListener("DOMContentLoaded", () => {
  new PopupController();
});

