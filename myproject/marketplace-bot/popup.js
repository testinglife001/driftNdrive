// marketplace-bot/popup.js
// Popup script for Dhaka Wheels Marketplace Lister

const API_BASE = "http://127.0.0.1:8000";

async function updateStatus() {
  const statusEl = document.getElementById("status");
  const jobInfoEl = document.getElementById("job-info");
  const startBtn = document.getElementById("start-btn");
  const nextJobEl = document.getElementById("next-job");

  try {
    // Check storage for current job
    const data = await new Promise(resolve => {
      chrome.storage.local.get(
        ["mpAutoActive", "mpVehicleData", "mpQueueAuto"],
        resolve
      );
    });

    if (data.mpAutoActive && data.mpVehicleData) {
      statusEl.className = "status active";
      statusEl.textContent = "Job ready!";
      
      jobInfoEl.style.display = "block";
      jobInfoEl.innerHTML = `
        <p><strong>Car:</strong> ${data.mpVehicleData.title || "N/A"}</p>
        <p><strong>Price:</strong> ${data.mpVehicleData.currency || "USD"} ${data.mpVehicleData.price || "N/A"}</p>
        <p><strong>Location:</strong> ${data.mpVehicleData.location || "N/A"}</p>
      `;
      
      startBtn.disabled = false;
      startBtn.textContent = "Start Listing";
    } else {
      statusEl.className = "status inactive";
      statusEl.textContent = "No job ready";
      startBtn.disabled = true;
      startBtn.textContent = "No Jobs";
    }

    // Fetch next job from queue
    try {
      const resp = await fetch(`${API_BASE}/api/cars/marketplace/queue/`);
      const jobs = await resp.json();
      const pending = jobs.find(j => j.status === "listing");
      
      if (pending && pending.title) {
        nextJobEl.textContent = pending.title.substring(0, 30) + "...";
      } else {
        nextJobEl.textContent = "Queue empty";
      }
    } catch (e) {
      nextJobEl.textContent = "API offline";
    }

  } catch (error) {
    statusEl.className = "status error";
    statusEl.textContent = "Error: " + error.message;
  }
}

async function startListing() {
  const startBtn = document.getElementById("start-btn");
  startBtn.disabled = true;
  startBtn.textContent = "Starting...";

  try {
    // Call Django to get extension data
    const resp = await fetch(`${API_BASE}/api/cars/marketplace/extension/`);
    const data = await resp.json();

    if (data.has_job) {
      // Store in chrome.storage
      await new Promise(resolve => {
        chrome.storage.local.set({
          mpAutoActive: true,
          mpVehicleData: data,
          mpSessionId: data.session_id,
          mpAutoPublish: true,
        }, resolve);
      });

      // Navigate to marketplace
      chrome.tabs.create({
        url: "https://www.facebook.com/marketplace/create/vehicle/",
        active: true
      });

      startBtn.textContent = "Job Started!";
      
      // Close popup after delay
      setTimeout(() => window.close(), 2000);
    } else {
      startBtn.disabled = false;
      startBtn.textContent = "No Jobs";
    }

  } catch (error) {
    startBtn.disabled = false;
    startBtn.textContent = "Error: " + error.message;
  }
}

// Initialize
document.addEventListener("DOMContentLoaded", () => {
  updateStatus();
  
  document.getElementById("start-btn").addEventListener("click", startListing);
});