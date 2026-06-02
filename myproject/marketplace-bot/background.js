// marketplace-bot/background.js
// Background service worker for Dhaka Wheels Marketplace Lister
// Reads job data from chrome.storage.local and triggers content script

const API_BASE = "http://127.0.0.1:8000";

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "GET_JOB") {
    fetchJobFromStorage().then(sendResponse);
    return true;
  }
  
  if (message.type === "START_LISTING") {
    startListingJob().then(sendResponse);
    return true;
  }
});

async function fetchJobFromStorage() {
  return new Promise((resolve) => {
    chrome.storage.local.get(
      ["mpAutoActive", "mpVehicleData", "mpSessionId", "mpSessionExpiresAt"],
      (data) => {
        if (data.mpAutoActive && data.mpVehicleData) {
          resolve({
            has_job: true,
            vehicle: data.mpVehicleData,
            session_id: data.mpSessionId,
            expires_at: data.mpSessionExpiresAt
          });
        } else {
          resolve({ has_job: false });
        }
      }
    );
  });
}

async function startListingJob() {
  try {
    // Fetch next job from Django API
    const response = await fetch(`${API_BASE}/api/cars/marketplace/extension/`);
    const data = await response.json();

    if (data.has_job) {
      // Store in chrome.storage.local for content script
      const jobData = {
        mpAutoActive: true,
        mpVehicleData: data,
        mpSessionId: data.session_id || `mp_${data.automobile_id}`,
        mpSessionExpiresAt: Date.now() + 30 * 60 * 1000, // 30 min
        mpAutoPublish: true,
      };

      await chrome.storage.local.set(jobData);

      // Navigate to marketplace create page
      const tab = await chrome.tabs.create({
        url: "https://www.facebook.com/marketplace/create/vehicle/",
        active: true
      });

      // Wait for page to load, then inject content script
      setTimeout(() => {
        chrome.tabs.sendMessage(tab.id, { type: "START_MARKETPLACE_JOB" });
      }, 3000);

      return { success: true, job: data };
    }

    return { success: false, message: "No jobs in queue" };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Periodic check - poll API for new jobs
async function pollForJobs() {
  try {
    const response = await fetch(`${API_BASE}/api/cars/marketplace/queue/`);
    const jobs = await response.json();

    // Check if there's a pending job
    const pending = jobs.find(j => j.status === "listing");
    if (pending && !pending.listing_id) {
      // Store for content script
      await chrome.storage.local.set({
        mpAutoActive: true,
        mpQueueAuto: true,
      });
    }
  } catch (e) {
    console.log("Poll error:", e);
  }
}

// Poll every 2 minutes
setInterval(pollForJobs, 2 * 60 * 1000);

// Note: Background service workers can't use certain chrome APIs
// If we need event pages, use these instead
chrome.runtime.onInstalled.addListener(() => {
  console.log("Dhaka Wheels Marketplace Lister installed");
});