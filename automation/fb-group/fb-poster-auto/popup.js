/**
 * popup.js — UI Logic for AutoPoster Popup
 *
 * Responsibilities:
 *   - Manage dynamic Facebook group URL input rows (add / remove).
 *   - Persist API base URL and group URLs in chrome.storage.local.
 *   - Fetch automobile data from the Django API by ID.
 *   - Trigger the background posting process and display real-time progress.
 *   - Send periodic keep-alive pings while posting is in progress.
 */

/* ──────────────── DOM References ──────────────── */

const apiBaseUrlInput = document.getElementById('apiBaseUrl');
const groupUrlList    = document.getElementById('groupUrlList');
const btnAddGroup     = document.getElementById('btnAddGroup');
const autoIdInput     = document.getElementById('autoIdInput');
const btnFetchAuto    = document.getElementById('btnFetchAuto');
const autoPreview     = document.getElementById('autoPreview');
const previewTitle    = document.getElementById('previewTitle');
const previewDetail   = document.getElementById('previewDetail');
const previewImages   = document.getElementById('previewImages');
const btnPostToGroups = document.getElementById('btnPostToGroups');
const progressBar     = document.getElementById('progressBar');
const statusArea      = document.getElementById('statusArea');

/* ──────────────── State ──────────────── */

let fetchedAutoData = null;   // Stores the most recently fetched automobile object
let isPosting       = false;  // True while a posting process is running
let keepAliveTimer  = null;   // Interval ID for the keep-alive ping

/* ──────────────── Initialisation ──────────────── */

document.addEventListener('DOMContentLoaded', init);

async function init() {
  // Restore saved settings from chrome.storage.local
  const stored = await chrome.storage.local.get(['apiBaseUrl', 'groupUrls']);
  if (stored.apiBaseUrl) {
    apiBaseUrlInput.value = stored.apiBaseUrl;
  }
  if (stored.groupUrls && stored.groupUrls.length > 0) {
    stored.groupUrls.forEach((url) => addGroupUrlRow(url));
  } else {
    addGroupUrlRow(); // Start with one empty row
  }

  // Persist API URL on change
  apiBaseUrlInput.addEventListener('change', () => {
    chrome.storage.local.set({ apiBaseUrl: apiBaseUrlInput.value.trim() });
  });

  // Wire buttons
  btnAddGroup.addEventListener('click', () => addGroupUrlRow());
  btnFetchAuto.addEventListener('click', fetchAutomobile);
  btnPostToGroups.addEventListener('click', startPosting);

  // Listen for progress updates from the background script
  chrome.runtime.onMessage.addListener(handleBackgroundMessage);
}

/* ──────────── Group URL Row Management ──────────── */

/**
 * Add a new group URL input row to the list.
 * @param {string} [value=''] — Pre-fill value (used when restoring from storage).
 */
function addGroupUrlRow(value = '') {
  const row = document.createElement('div');
  row.className = 'group-url-item';

  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'https://www.facebook.com/groups/...';
  input.value = value;
  input.addEventListener('change', persistGroupUrls);

  const removeBtn = document.createElement('button');
  removeBtn.className = 'btn-remove';
  removeBtn.textContent = '✕';
  removeBtn.title = 'Remove this group URL';
  removeBtn.addEventListener('click', () => {
    row.remove();
    // Ensure at least one row remains
    if (groupUrlList.querySelectorAll('.group-url-item').length === 0) {
      addGroupUrlRow();
    }
    persistGroupUrls();
  });

  row.appendChild(input);
  row.appendChild(removeBtn);
  groupUrlList.appendChild(row);

  // Focus the newly added input
  input.focus();
}

/**
 * Persist the current list of group URLs to chrome.storage.local.
 */
function persistGroupUrls() {
  const inputs = groupUrlList.querySelectorAll('.group-url-item input');
  const urls = Array.from(inputs)
    .map((input) => input.value.trim())
    .filter((url) => url.length > 0);
  chrome.storage.local.set({ groupUrls: urls });
  updatePostButtonState();
}

/**
 * Retrieve all non-empty group URLs from the input rows.
 * @returns {string[]}
 */
function getGroupUrls() {
  const inputs = groupUrlList.querySelectorAll('.group-url-item input');
  return Array.from(inputs)
    .map((input) => input.value.trim())
    .filter((url) => url.length > 0);
}

/* ──────────── Fetch Automobile Data ──────────── */

async function fetchAutomobile() {
  const autoId = autoIdInput.value.trim();
  if (!autoId) {
    logStatus('Please enter an Automobile ID.', 'error');
    return;
  }

  const baseUrl = apiBaseUrlInput.value.trim() || 'http://localhost:8000';
  const apiUrl = `${baseUrl.replace(/\/+$/, '')}/api/automobiles/${autoId}/`;

  logStatus(`Fetching automobile #${autoId} from ${apiUrl} ...`, 'info');
  btnFetchAuto.disabled = true;

  try {
    const response = await fetch(apiUrl);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    const data = await response.json();
    fetchedAutoData = data;

    // Populate preview card
    previewTitle.textContent = data.title || `${data.make} ${data.brand} ${data.model}`;
    previewDetail.innerHTML = [
      data.make   ? `Make: ${data.make}` : '',
      data.brand  ? `Brand: ${data.brand}` : '',
      data.model  ? `Model: ${data.model}` : '',
      data.year   ? `Year: ${data.year}` : '',
      data.price  ? `Price: $${Number(data.price).toLocaleString()}` : '',
    ].filter(Boolean).join(' &bull; ');

    const imageCount = data.images ? data.images.length : 0;
    previewImages.textContent = imageCount > 0 ? `📷 ${imageCount} image(s) attached` : '';

    autoPreview.classList.add('visible');
    logStatus(`Fetched "${data.title}" successfully.`, 'success');
    updatePostButtonState();
  } catch (err) {
    fetchedAutoData = null;
    autoPreview.classList.remove('visible');
    logStatus(`Fetch failed: ${err.message}`, 'error');
    updatePostButtonState();
  } finally {
    btnFetchAuto.disabled = false;
  }
}

/* ──────────── Start Posting Process ──────────── */

function startPosting() {
  const groupUrls = getGroupUrls();
  if (groupUrls.length === 0) {
    logStatus('Add at least one Facebook group URL.', 'error');
    return;
  }
  if (!fetchedAutoData) {
    logStatus('Fetch an automobile listing first.', 'error');
    return;
  }

  isPosting = true;
  setUIForPosting(true);
  logStatus('Initiating posting process …', 'info');

  chrome.runtime.sendMessage(
    {
      action: 'startPosting',
      groupUrls: groupUrls,
      autoData: fetchedAutoData,
    },
    (response) => {
      if (chrome.runtime.lastError) {
        logStatus(`Error: ${chrome.runtime.lastError.message}`, 'error');
        setUIForPosting(false);
        isPosting = false;
        return;
      }
      if (response && !response.success) {
        logStatus(response.error || 'Failed to start posting.', 'error');
        setUIForPosting(false);
        isPosting = false;
      }
    }
  );

  // Start keep-alive pings to prevent service worker termination
  startKeepAlive();
}

/* ──────────── Keep-Alive Mechanism ──────────── */

/**
 * Send a ping to the service worker every 20 seconds while posting
 * to prevent MV3 service worker idle termination.
 */
function startKeepAlive() {
  stopKeepAlive();
  keepAliveTimer = setInterval(() => {
    chrome.runtime.sendMessage({ action: 'ping' }).catch(() => {});
  }, 20000);
}

function stopKeepAlive() {
  if (keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
}

/* ──────────── Background Message Handler ──────────── */

function handleBackgroundMessage(message) {
  if (message.action !== 'postingProgress') return;

  const { status, currentGroupIndex, totalGroups, results } = message;

  // Update progress bar
  const pct = totalGroups > 0 ? ((currentGroupIndex + (status === 'step_complete' ? 1 : 0)) / totalGroups) * 100 : 0;
  progressBar.style.width = `${Math.min(pct, 100)}%`;

  switch (status) {
    case 'processing':
      logStatus(`Posting to group ${currentGroupIndex + 1} of ${totalGroups} …`, 'info');
      break;

    case 'step_complete': {
      const lastResult = results[results.length - 1];
      if (lastResult && lastResult.success) {
        logStatus(`✔ Group ${currentGroupIndex + 1} — Posted successfully.`, 'success');
      } else {
        const errMsg = lastResult ? lastResult.error : 'Unknown error';
        const fallbackNote = lastResult && lastResult.fallback ? ' (Content copied to clipboard.)' : '';
        logStatus(`✘ Group ${currentGroupIndex + 1} — Failed: ${errMsg}${fallbackNote}`, 'error');
      }
      break;
    }

    case 'waiting': {
      const delaySec = Math.round((message.nextDelayMs || 30000) / 1000);
      logStatus(`Waiting ${delaySec}s before next group (rate-limit compliance) …`, 'warn');
      break;
    }

    case 'complete':
      logStatus('✔ All groups processed.', 'success');
      finishPosting();
      break;

    case 'cancelled':
      logStatus('Posting cancelled.', 'warn');
      finishPosting();
      break;
  }
}

function finishPosting() {
  isPosting = false;
  stopKeepAlive();
  setUIForPosting(false);
  progressBar.style.width = '100%';
}

/* ──────────── UI Helpers ──────────── */

function updatePostButtonState() {
  const hasUrls = getGroupUrls().length > 0;
  const hasData = fetchedAutoData !== null;
  btnPostToGroups.disabled = !hasUrls || !hasData || isPosting;
}

function setUIForPosting(posting) {
  btnPostToGroups.disabled = posting;
  btnPostToGroups.textContent = posting ? '⏳ Posting in progress …' : '🚀 Post to Groups';
  btnFetchAuto.disabled = posting;
  autoIdInput.disabled = posting;
  apiBaseUrlInput.disabled = posting;

  // Disable group URL inputs during posting
  groupUrlList.querySelectorAll('input').forEach((input) => { input.disabled = posting; });
  groupUrlList.querySelectorAll('.btn-remove').forEach((btn) => { btn.disabled = posting; });
  btnAddGroup.disabled = posting;
}

/**
 * Append a timestamped, colour-coded log entry to the status area.
 * @param {string} text
 * @param {'info'|'success'|'error'|'warn'} level
 */
function logStatus(text, level = 'info') {
  const entry = document.createElement('div');
  entry.className = `log-${level}`;
  const time = new Date().toLocaleTimeString();
  entry.textContent = `[${time}] ${text}`;
  statusArea.appendChild(entry);
  statusArea.scrollTop = statusArea.scrollHeight;
}