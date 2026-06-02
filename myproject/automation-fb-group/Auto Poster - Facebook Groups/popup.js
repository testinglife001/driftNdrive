/**
 * popup.js
 * Handles UI interactions, API fetching, and messaging to background.js.
 */

document.addEventListener('DOMContentLoaded', () => {
  const apiBaseUrlInput = document.getElementById('apiBaseUrl');
  const autoIdInput = document.getElementById('autoId');
  const fetchBtn = document.getElementById('fetchBtn');
  const groupUrlsContainer = document.getElementById('groupUrlsContainer');
  const addGroupBtn = document.getElementById('addGroupBtn');
  const postBtn = document.getElementById('postBtn');
  const statusBox = document.getElementById('statusBox');

  let currentAutoData = null;

  // Initialize with one empty group URL input
  addGroupInput();

  // Event Listeners
  addGroupBtn.addEventListener('click', () => addGroupInput());
  fetchBtn.addEventListener('click', fetchAutomobileData);
  postBtn.addEventListener('click', startPosting);

  /**
   * Adds a new floating input field for Facebook Group URLs
   */
  function addGroupInput(value = '') {
    const wrapper = document.createElement('div');
    wrapper.className = 'group-input-wrapper';
    
    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'https://www.facebook.com/groups/...';
    input.value = value;
    input.className = 'group-url-input';
    
    const removeBtn = document.createElement('button');
    removeBtn.className = 'btn-remove';
    removeBtn.textContent = 'X';
    removeBtn.addEventListener('click', () => {
      wrapper.remove();
    });

    wrapper.appendChild(input);
    wrapper.appendChild(removeBtn);
    groupUrlsContainer.appendChild(wrapper);
  }

  /**
   * Fetches Automobile data from the Django Backend
   */
  async function fetchAutomobileData() {
    const autoId = autoIdInput.value;
    const baseUrl = apiBaseUrlInput.value.replace(/\/$/, '');
    
    if (!autoId) {
      updateStatus('Please enter an Automobile ID.', 'error');
      return;
    }

    updateStatus('Fetching data from Django...', '');
    fetchBtn.disabled = true;

    try {
      // Using the endpoint defined in the Django views
      const response = await fetch(`${baseUrl}/automobile/${autoId}/automation-data/?mode=group_post`);
      if (!response.ok) throw new Error(`API returned status ${response.status}`);
      
      const data = await response.json();
      currentAutoData = data;
      
      updateStatus(`Fetched: ${data.automobile.title} | Ready to post.`, 'success');
      postBtn.disabled = false;
    } catch (error) {
      updateStatus(`Fetch Error: ${error.message}`, 'error');
      postBtn.disabled = true;
    } finally {
      fetchBtn.disabled = false;
    }
  }

  /**
   * Gathers URLs and sends message to background.js to begin orchestration
   */
  function startPosting() {
    const groupInputs = document.querySelectorAll('.group-url-input');
    const groupUrls = Array.from(groupInputs)
                          .map(input => input.value.trim())
                          .filter(url => url.length > 0);

    if (groupUrls.length === 0) {
      updateStatus('Please add at least one Group URL.', 'error');
      return;
    }
    if (!currentAutoData) {
      updateStatus('Please fetch Automobile data first.', 'error');
      return;
    }

    // Send data to background service worker
    chrome.runtime.sendMessage({
      action: 'startGroupPosting',
      autoData: currentAutoData,
      groupUrls: groupUrls
    }, (response) => {
      updateStatus("Posting sequence initiated. Check extension badge/status.", "success");
      postBtn.disabled = true;
    });
  }

  function updateStatus(message, type) {
    statusBox.textContent = message;
    statusBox.className = `status-box ${type}`;
  }
});