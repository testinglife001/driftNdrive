/**
 * FB Group Draft Assistant - Background Script
 * Polls Django API for next draft, manages sessions, routes to content script.
 */

const CONFIG = {
  API_BASE: "http://127.0.0.1:8000/api/cars",
  POLL_INTERVAL_MS: 2 * 60 * 1000, // 2 minutes
  SESSION_KEY: "draft_assistant_session",
};

class DraftAssistantBackground {
  constructor() {
    this.isRunning = false;
    this.currentDraft = null;
    this.sessionId = this._generateSessionId();
  }

  _generateSessionId() {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  async init() {
    console.log("[DraftAssistant] Background initialized");
    
    // Set up alarm for polling
    chrome.alarms.create("pollDrafts", {
      periodInMinutes: 2,
    });

    chrome.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name === "pollDrafts") {
        this.pollNextDraft();
      }
    });

    // Listen for messages from content script and popup
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep channel open for async
    });

    // Initial poll
    this.pollNextDraft();
  }

  async handleMessage(message, sender, sendResponse) {
    switch (message.type) {
      case "GET_STATUS":
        sendResponse({
          isRunning: this.isRunning,
          currentDraft: this.currentDraft,
          sessionId: this.sessionId,
        });
        break;

      case "START_ASSISTANT":
        this.isRunning = true;
        await this.pollNextDraft();
        sendResponse({ success: true });
        break;

      case "STOP_ASSISTANT":
        this.isRunning = false;
        sendResponse({ success: true });
        break;

      case "DRAFT_RESULT":
        await this.reportDraftResult(message.draftId, message.result, message.details);
        this.currentDraft = null;
        sendResponse({ success: true });
        break;

      case "WARMUP_DONE":
        await this.reportEngagement(message.groupId, "like");
        sendResponse({ success: true });
        break;

      case "FETCH_NEXT_NOW":
        const draft = await this.pollNextDraft();
        sendResponse({ draft });
        break;

      default:
        sendResponse({ error: "Unknown message type" });
    }
  }

  async pollNextDraft() {
    if (!this.isRunning) {
      console.log("[DraftAssistant] Not running, skipping poll");
      return null;
    }

    if (this.currentDraft) {
      console.log("[DraftAssistant] Already processing draft, skipping poll");
      return this.currentDraft;
    }

    try {
      console.log("[DraftAssistant] Polling for next draft...");
      const response = await fetch(`${CONFIG.API_BASE}/drafts/next/`);

      if (response.status === 204) {
        console.log("[DraftAssistant] No drafts available");
        return null;
      }

      if (response.status === 429) {
        const data = await response.json();
        console.log("[DraftAssistant] Rate limited:", data.error);
        return null;
      }

      if (!response.ok) {
        console.error("[DraftAssistant] API error:", response.status);
        return null;
      }

      const draft = await response.json();
      console.log("[DraftAssistant] Got draft:", draft.draft_id);

      this.currentDraft = draft;
      await this.processDraft(draft);
      return draft;

    } catch (error) {
      console.error("[DraftAssistant] Poll error:", error);
      return null;
    }
  }

  async processDraft(draft) {
    if (draft.warmup_required) {
      console.log("[DraftAssistant] Warmup required for group:", draft.group_name);
      await this.openGroupForWarmup(draft);
    } else {
      console.log("[DraftAssistant] Opening group for draft:", draft.group_name);
      await this.openGroupForDraft(draft);
    }
  }

  async openGroupForDraft(draft) {
    try {
      const tab = await chrome.tabs.create({
        url: draft.group_url,
        active: true,
      });

      // Wait for page load then inject content script
      chrome.tabs.onUpdated.addListener(function listener(tabId, info) {
        if (tabId === tab.id && info.status === "complete") {
          chrome.tabs.onUpdated.removeListener(listener);
          
          // Send draft data to content script
          setTimeout(() => {
            chrome.tabs.sendMessage(tabId, {
              type: "PROCESS_DRAFT",
              draft: draft,
              sessionId: this.sessionId,
            }).catch(err => console.log("[DraftAssistant] Tab not ready yet"));
          }, 3000);
        }
      }.bind(this));

    } catch (error) {
      console.error("[DraftAssistant] Error opening group:", error);
    }
  }

  async openGroupForWarmup(draft) {
    try {
      const tab = await chrome.tabs.create({
        url: draft.group_url,
        active: true,
      });

      chrome.tabs.onUpdated.addListener(function listener(tabId, info) {
        if (tabId === tab.id && info.status === "complete") {
          chrome.tabs.onUpdated.removeListener(listener);
          
          setTimeout(() => {
            chrome.tabs.sendMessage(tabId, {
              type: "WARMUP_MODE",
              draft: draft,
              sessionId: this.sessionId,
            }).catch(err => console.log("[DraftAssistant] Tab not ready yet"));
          }, 3000);
        }
      }.bind(this));

    } catch (error) {
      console.error("[DraftAssistant] Error opening group for warmup:", error);
    }
  }

  async reportDraftResult(draftId, result, details = {}) {
    try {
      const response = await fetch(`${CONFIG.API_BASE}/drafts/${draftId}/report/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          result: result,
          post_url: details.postUrl || "",
          error: details.error || "",
          fb_post_id: details.fbPostId || "",
        }),
      });

      if (!response.ok) {
        console.error("[DraftAssistant] Failed to report result:", response.status);
      } else {
        console.log("[DraftAssistant] Result reported:", result);
      }
    } catch (error) {
      console.error("[DraftAssistant] Error reporting result:", error);
    }
  }

  async reportEngagement(groupId, engagementType) {
    try {
      const response = await fetch(`${CONFIG.API_BASE}/groups/${groupId}/engage/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          engagement_type: engagementType,
        }),
      });

      if (!response.ok) {
        console.error("[DraftAssistant] Failed to report engagement:", response.status);
      } else {
        console.log("[DraftAssistant] Engagement reported:", engagementType);
      }
    } catch (error) {
      console.error("[DraftAssistant] Error reporting engagement:", error);
    }
  }
}

// Initialize
const assistant = new DraftAssistantBackground();
assistant.init();

