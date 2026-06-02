/**
 * popup.js — UI Logic for AutoPost Popup
 *
 * PURPOSE:
 *   Manages all popup user-interface interactions and serves as the
 *   primary control panel for the extension's posting workflow.
 *
 * RESPONSIBILITIES:
 *   1. Manage the dynamic floating list of Facebook group URL inputs
 *      (add / remove rows with animation).
 *   2. Persist API base URL and group URLs in chrome.storage.local so
 *      they survive popup closure.
 *   3. Fetch automobile data from the Django REST API by ID.
 *   4. Preview fetched automobile data in the UI.
 *   5. Trigger the background posting process and display real-time
 *      progress updates.
 *   6. Send periodic keep-alive pings to prevent MV3 service-worker
 *      termination during lengthy posting sessions.
 *   7. Allow the user to cancel an in-progress posting session.
 */

/* ======================================================================
   DOM REFERENCES
   ====================================================================== */

const apiBaseUrlInput = document.getElementById('apiBaseUrl');
const groupUrlList    = document.getElementById('groupUrlList');
const btnAddGroup     = document.getElementById('btnAddGroup');
const urlCounter      = document.getElementById('urlCounter');
const autoIdInput     = document.getElementById('autoIdInput');
const btnFetchAuto    = document.getElementById('btnFetchAuto');
const autoPreview     = document.getElementById('autoPreview');
const previewTitle    = document.getElementById('previewTitle');
const previewDetail   = document.getElementById('previewDetail');
const previewImages   = document.getElementById('previewImages');
const btnPostToGroups = document.getElementById('btnPostToGroups');
const btnCancelPosting = document.getElementById('btnCancelPosting');
const progressBar     = document.getElementById('progressBar');
const statusArea      = document.getElementById('statusArea');

/* ======================================================================
   STATE
   ====================================================================== */

let fetchedAutoData = null;   // Most recently fetched automobile object
let isPosting       = false;  // True while a posting process is running
let keepAliveTimer  = null;   // Interval ID for keep-alive pings

/* ======================================================================
   INITIALISATION
   ====================================================================== */

document.addEventListener('DOMContentLoaded', init);

async function init() {
  /* Restore saved settings */
  const stored = await chrome.storage.local.get(['apiBaseUrl', 'groupUrls']);

  if (stored.apiBaseUrl) {
    apiBaseUrlInput.value = stored.apiBaseUrl;
  }

  if (stored.groupUrls && stored.groupUrls.length > 0) {
    stored.groupUrls.forEach((url) => addGroupUrlRow(url));
  } else {
    /* Start with one empty row */
    addGroupUrlRow();
  }

  /* Persist API URL on change */
  apiBaseUrlInput.addEventListener('change', () => {
    chrome.storage.local.set({ apiBaseUrl: apiBaseUrlInput.value.trim() });
  });

  /* Wire buttons */
  btnAddGroup.addEventListener('click', () => addGroupUrlRow());
  btnFetchAuto.addEventListener('click', fetchAutomobile);
  btnPostToGroups.addEventListener('click', startPosting);
  btnCancelPosting.addEventListener('click', cancelPosting);

  /* Listen for progress updates from the background script */
  chrome.runtime.onMessage.addListener(handleBackgroundMessage);
}

/* ======================================================================
   GROUP URL ROW MANAGEMENT (Floating Component)
   ====================================================================== */

/**
 * Add a new group URL input row to the floating list.
 * The row animates in with a CSS floatIn keyframe.
 *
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
  removeBtn.className = 'btn-remove-url';
  removeBtn.textContent = '✕';
  removeBtn.title = 'Remove this group URL';
  removeBtn.addEventListener('click', () => {
    /* Animate out before removing */
    row.style.transition = 'opacity 0.2s, transform 0.2s';
    row.style.opacity = '0';
    row.style.transform = 'translateY(-8px) scale(0.97)';
    setTimeout(() => {
      row.remove();
      /* Ensure at least one row remains */
      if (groupUrlList.querySelectorAll('.group-url-item').length === 0) {
        addGroupUrlRow();
      }
      persistGroupUrls();
    }, 200);
  });

  row.appendChild(input);
  row.appendChild(removeBtn);
  groupUrlList.appendChild(row);

  /* Auto-scroll to the newly added row */
  groupUrlList.scrollTop = groupUrlList.scrollHeight;

  /* Focus the new input */
  input.focus();

  updateUrlCounter();
}

/**
 * Persist the current list of group URLs to chrome.storage.local.
 */
function persistGroupUrls() {
  const urls = getGroupUrls();
  chrome.storage.local.set({ groupUrls: urls });
  updateUrlCounter();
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

/**
 * Update the URL counter badge.
 */
function updateUrlCounter() {
  const count = getGroupUrls().length;
  urlCounter.textContent = count;
}

/* ======================================================================
   FETCH AUTOMOBILE DATA
   ====================================================================== */

async function fetchAutomobile() {
  const autoId = autoIdInput.value.trim();
  if (!autoId) {
    logStatus('Please enter an Automobile ID.', 'error');
    return;
  }

  const baseUrl = apiBaseUrlInput.value.trim() || 'http://localhost:8000';
  const apiUrl = `${baseUrl.replace(/\/+$/, '')}/api/automobiles/${autoId}/`;

  logStatus(`Fetching automobile #${autoId} from ${apiUrl} …`, 'info');
  btnFetchAuto.disabled = true;

  try {
    const response = await fetch(apiUrl);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    const data = await response.json();
    fetchedAutoData = data;

    /* Populate preview card */
    previewTitle.textContent = data.title || [data.year, data.make, data.brand, data.model].filter(Boolean).join(' ');

    const detailParts = [];
    if (data.make)   detailParts.push(`Make: ${data.make}`);
    if (data.brand)  detailParts.push(`Brand: ${data.brand}`);
    if (data.model)  detailParts.push(`Model: ${data.model}`);
    if (data.year)   detailParts.push(`Year: ${data.year}`);
    if (data.price)  detailParts.push(`Price: $${Number(data.price).toLocaleString()}`);
    previewDetail.innerHTML = detailParts.map((p) => `• ${p}`).join('<br/>');

    const imageCount = data.images ? data.images.length : 0;
    previewImages.textContent = imageCount > 0 ? `📷 ${imageCount} image(s) attached` : '📷 No images';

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

/* ======================================================================
   START POSTING PROCESS
   ====================================================================== */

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
  logStatus(`Initiating posting to ${groupUrls.length} group(s) …`, 'info');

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

  startKeepAlive();
}

function cancelPosting() {
  chrome.runtime.sendMessage({ action: 'cancelPosting' }, () => {
    logStatus('Cancelling posting process …', 'warn');
    isPosting = false;
    stopKeepAlive();
    setUIForPosting(false);
  });
}

/* ======================================================================
   KEEP-ALIVE MECHANISM
   ====================================================================== */

/**
 * MV3 service workers are terminated after ~5 minutes of inactivity.
 * Sending a ping every 20 seconds prevents termination during
 * lengthy posting sessions (e.g. 10 groups × 45s delay = 7.5 min).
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

/* ======================================================================
   BACKGROUND MESSAGE HANDLER
   ====================================================================== */

function handleBackgroundMessage(message) {
  if (message.action !== 'postingProgress') return;

  const { status, currentGroupIndex, totalGroups, results } = message;

  /* Update progress bar */
  const completedSteps = status === 'step_complete' ? currentGroupIndex + 1 : currentGroupIndex;
  const pct = totalGroups > 0 ? (completedSteps / totalGroups) * 100 : 0;
  progressBar.style.width = `${Math.min(pct, 100)}%`;

  switch (status) {
    case 'processing':
      logStatus(`Posting to group ${currentGroupIndex + 1} of ${totalGroups} …`, 'info');
      break;

    case 'step_complete': {
      const lastResult = results[results.length - 1];
      if (lastResult && lastResult.success) {
        const approvalNote = lastResult.approvalPending ? ' (Pending admin approval)' : '';
        logStatus(`✔ Group ${currentGroupIndex + 1} — Posted successfully.${approvalNote}`, 'success');
      } else {
        const errMsg = lastResult ? lastResult.error : 'Unknown error';
        const fallbackNote = lastResult && lastResult.fallback ? ' Content copied to clipboard for manual posting.' : '';
        logStatus(`✘ Group ${currentGroupIndex + 1} — Failed: ${errMsg}${fallbackNote}`, 'error');
      }
      break;
    }

    case 'waiting': {
      const delaySec = Math.round((message.nextDelayMs || 30000) / 1000);
      logStatus(`⏳ Waiting ${delaySec}s before next group (rate-limit compliance) …`, 'warn');
      break;
    }

    case 'complete':
      logStatus('✔ All groups processed. Posting complete.', 'success');
      finishPosting();
      break;

    case 'cancelled':
      logStatus('Posting cancelled by user.', 'warn');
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

/* ======================================================================
   UI HELPERS
   ====================================================================== */

function updatePostButtonState() {
  const hasUrls = getGroupUrls().length > 0;
  const hasData = fetchedAutoData !== null;
  btnPostToGroups.disabled = !hasUrls || !hasData || isPosting;
}

/**
 * Toggle UI elements between idle and posting states.
 * @param {boolean} posting
 */
function setUIForPosting(posting) {
  btnPostToGroups.style.display = posting ? 'none' : 'block';
  btnCancelPosting.style.display = posting ? 'block' : 'none';
  btnFetchAuto.disabled = posting;
  autoIdInput.disabled = posting;
  apiBaseUrlInput.disabled = posting;
  btnAddGroup.disabled = posting;

  groupUrlList.querySelectorAll('input').forEach((input) => { input.disabled = posting; });
  groupUrlList.querySelectorAll('.btn-remove-url').forEach((btn) => { btn.disabled = posting; });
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