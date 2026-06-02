document.getElementById('startBtn').addEventListener('click', async () => {
  const autoId = document.getElementById('autoId').value.trim();
  const statusDiv = document.getElementById('status');
  const startBtn = document.getElementById('startBtn');

  if (!autoId) {
    statusDiv.innerText = "Error: Please enter a valid ID.";
    statusDiv.style.color = "red";
    return;
  }

  startBtn.disabled = true;
  statusDiv.innerText = "Fetching vehicle data...";
  statusDiv.style.color = "#555";

  // Send message to background script to initiate flow
  chrome.runtime.sendMessage({ action: "START_AUTOMATION", autoId: autoId }, (response) => {
    if (chrome.runtime.lastError) {
      statusDiv.innerText = "Error: Background script unreachable.";
      statusDiv.style.color = "red";
      startBtn.disabled = false;
      return;
    }
    
    if (response && response.success) {
      statusDiv.innerText = "Data fetched! Opening Facebook Marketplace...";
      statusDiv.style.color = "green";
    } else {
      statusDiv.innerText = `Error: ${response?.error || 'Unknown error'}`;
      statusDiv.style.color = "red";
      startBtn.disabled = false;
    }
  });
});

// Listen for step updates from content/background script
chrome.runtime.onMessage.addListener((message) => {
  if (message.action === "UPDATE_STATUS") {
    const statusDiv = document.getElementById('status');
    if (statusDiv) statusDiv.innerText = message.text;
  }
});