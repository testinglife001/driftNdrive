/**
 * popup.js — UI logic for the Auto Poster popup.
 *
 * Manages:
 *  - API configuration persistence (chrome.storage)
 *  - Dynamic Facebook group URL inputs (add / remove)
 *  - Fetching automobile data
 *  - Triggering the posting sequence
 *  - Displaying progress logs
 */

/* ──────────────────────── DOM References ─────────────────────── */

const $apiToggle      = document.getElementById('apiToggle');
const $apiBody        = document.getElementById('apiBody');
const $apiBaseUrl     = document.getElementById('apiBaseUrl');
const $apiKey         = document.getElementById('apiKey');
const $saveApiBtn     = document.getElementById('saveApiBtn');
const $autoId         = document.getElementById('autoId');
const $fetchBtn       = document.getElementById('fetchBtn');
const $autoPreview    = document.getElementById('autoPreview');
const $groupContainer = document.getElementById('groupUrlsContainer');
const $addGroupBtn    = document.getElementById('addGroupBtn');
const $postBtn        = document.getElementById('postBtn');
const $logArea        = document.getElementById('logArea');

/* ──────────────────────── State ──────────────────────────────── */

let fetchedAutoData  = null;   // Automobile JSON from the API
let fetchedImageUrls = [];     // Array of Cloudinary image URLs

const MAX_GROUPS = 10;
const GROUP_URL_PATTERN = /^https:\/\/(www\.|m\.)?facebook\.com\/groups\/[^/]+\/?$/;

/* ────────────────────── Initialisation ───────────────────────── */

document.addEventListener('DOMContentLoaded', async () => {
  // Load saved API settings
  const stored = await chrome.storage.local.get(['apiBaseUrl', 'apiKey']);
  if (stored.apiBaseUrl) $apiBaseUrl.value = stored.apiBaseUrl;
  if (stored.apiKey)     $apiKey.value     = stored.apiKey;

  // Load saved group URLs
  const storedGroups = await chrome.storage.local.get('groupUrls');
  const savedUrls = storedGroups.groupUrls || [''];
  savedUrls.forEach(url => addGroupUrlRow(url));

  // Ensure at least one row
  if ($groupContainer.children.length === 0) addGroupUrlRow();

  // Load any in-progress state
  refreshProgress();
});

/* ───────────────── Collapsible API Section ───────────────────── */

 $apiToggle.addEventListener('click', () => {
  const expanded = $apiToggle.getAttribute('aria-expanded') === 'true';
  $apiToggle.setAttribute('aria-expanded', String(!expanded));
  $apiBody.classList.toggle('collapsed', expanded);
});

 $saveApiBtn.addEventListener('click', async () => {
  await chrome.storage.local.set({
    apiBaseUrl: $apiBaseUrl.value.trim(),
    apiKey:     $apiKey.value.trim()
  });
  log('✓ API settings saved.', 'success');
});

/* ──────────────── Dynamic Group URL Inputs ───────────────────── */

 $addGroupBtn.addEventListener('click', () => {
  const currentCount = $groupContainer.children.length;
  if (currentCount >= MAX_GROUPS) {
    log(`Maximum ${MAX_GROUPS} groups per batch.`, 'warn');
    return;
  }
  addGroupUrlRow();
});

function addGroupUrlRow(value = '') {
  const row = document.createElement('div');
  row.className = 'group-url-row';

  const input = document.createElement('input');
  input.type = 'url';
  input.placeholder = 'https://www.facebook.com/groups/…';
  input.value = value;
  input.addEventListener('input', validateAndPersist);

  const removeBtn = document.createElement('button');
  removeBtn.className = 'btn btn-danger btn-sm remove-group-btn';
  removeBtn.textContent = '×';
  removeBtn.title = 'Remove this group';
  removeBtn.addEventListener('click', () => {
    // Don't remove the last row — just clear it
    if ($groupContainer.children.length <= 1) {
      input.value = '';
      validateAndPersist();
      return;
    }
    row.style.opacity = '0';
    row.style.transform = 'translateY(-8px)';
    setTimeout(() => {
      row.remove();
      validateAndPersist();
    }, 200);
  });

  row.appendChild(input);
  row.appendChild(removeBtn);
  $groupContainer.appendChild(row);

  input.focus();
  validateAndPersist();
}

function getGroupUrls() {
  const inputs = $groupContainer.querySelectorAll('input[type="url"]');
  return Array.from(inputs)
    .map(i => i.value.trim())
    .filter(v => v.length > 0);
}

function validateGroupUrls() {
  const urls = getGroupUrls();
  return urls.every(u => GROUP_URL_PATTERN.test(u));
}

async function validateAndPersist() {
  const urls = getGroupUrls();
  await chrome.storage.local.set({ groupUrls: urls });
  updatePostButton();
}

/* ──────────────── Fetch Automobile ───────────────────────────── */

 $fetchBtn.addEventListener('click', async () => {
  const autoId = $autoId.value.trim();
  if (!autoId) {
    log('Please enter an Automobile ID.', 'error');
    return;
  }

  const apiBaseUrl = $apiBaseUrl.value.trim();
  if (!apiBaseUrl) {
    log('Please configure the API Base URL first.', 'error');
    return;
  }

  $fetchBtn.disabled = true;
  $fetchBtn.textContent = 'Fetching…';
  log('Fetching automobile data…', 'info');

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'fetchAutomobile',
      autoId,
      apiBaseUrl,
      apiKey: $apiKey.value.trim()
    });

    if (!response.success) {
      throw new Error(response.error || 'Unknown API error');
    }

    fetchedAutoData  = response.data;
    fetchedImageUrls = response.imageUrls || [];

    // Show preview
    showAutoPreview(response.data, fetchedImageUrls);
    log(`✓ Fetched: ${response.data.title || 'Automobile #' + autoId}`, 'success');
    if (fetchedImageUrls.length > 0) {
      log(`  ${fetchedImageUrls.length} image(s) found.`, 'info');
    }

  } catch (err) {
    log(`✗ Fetch failed: ${err.message}`, 'error');
    fetchedAutoData  = null;
    fetchedImageUrls = [];
    $autoPreview.classList.add('hidden');
  }

  $fetchBtn.disabled = false;
  $fetchBtn.textContent = 'Fetch';
  updatePostButton();
});

function showAutoPreview(data, imageUrls) {
  const price = data.price ? `$${Number(data.price).toLocaleString()}` : 'N/A';

  let html = `<div class="preview-title">${escapeHtml(data.title || 'Untitled')}</div>`;
  html += `Make: ${escapeHtml(data.make || '—')}\n`;
  html += `Brand: ${escapeHtml(data.brand || '—')}\n`;
  html += `Model: ${escapeHtml(data.model || '—')}\n`;
  html += `Price: ${price}\n`;
  if (data.features) html += `Features: ${escapeHtml(data.features)}\n`;
  if (data.description) html += `\n${escapeHtml(data.description)}`;
  if (imageUrls.length > 0) {
    html += `\n<div class="preview-images">📷 ${imageUrls.length} image(s) attached</div>`;
  }

  $autoPreview.innerHTML = html;
  $autoPreview.classList.remove('hidden');
}

/* ──────────────── Post to Groups ─────────────────────────────── */

 $postBtn.addEventListener('click', async () => {
  if (!fetchedAutoData) {
    log('Fetch an automobile first.', 'error');
    return;
  }

  const groupUrls = getGroupUrls();
  if (groupUrls.length === 0) {
    log('Add at least one Facebook group URL.', 'error');
    return;
  }

  if (!validateGroupUrls()) {
    log('One or more group URLs are invalid. Expected format: https://www.facebook.com/groups/<id-or-name>/', 'error');
    return;
  }

  const confirmed = confirm(
    `You are about to post "${fetchedAutoData.title}" to ${groupUrls.length} group(s).\n\n` +
    'Make sure you are logged into Facebook in this browser.\n\nContinue?'
  );
  if (!confirmed) return;

  $postBtn.disabled = true;
  $postBtn.textContent = 'Posting…';

  log(`🚀 Starting posting sequence — ${groupUrls.length} group(s)`, 'info');

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'startPosting',
      autoData: fetchedAutoData,
      imageUrls: fetchedImageUrls,
      groupUrls,
      apiBaseUrl: $apiBaseUrl.value.trim(),
      apiKey: $apiKey.value.trim()
    });

    if (response && response.success) {
      const successes = response.results.filter(r => r.success).length;
      const failures  = response.results.filter(r => !r.success).length;
      log(`\n✅ Done! ${successes} succeeded, ${failures} failed.`, successes > 0 ? 'success' : 'error');
    } else {
      log(`✗ Posting failed: ${response?.error || 'Unknown error'}`, 'error');
    }
  } catch (err) {
    log(`✗ Unexpected error: ${err.message}`, 'error');
  }

  $postBtn.disabled = false;
  $postBtn.textContent = '🚀 Post to Groups';
  updatePostButton();
});

/* ──────────────── Post Button State ──────────────────────────── */

function updatePostButton() {
  const hasAuto = fetchedAutoData !== null;
  const hasUrls = getGroupUrls().length > 0;
  $postBtn.disabled = !(hasAuto && hasUrls);
}

/* ──────────────── Progress Polling ───────────────────────────── */

let progressInterval = null;

async function refreshProgress() {
  const data = await chrome.storage.local.get('postingProgress');
  const progress = data.postingProgress;

  if (progress && progress.status === 'running') {
    // Show live logs
    $logArea.innerHTML = '';
    progress.logs.forEach(line => {
      const cls = line.includes('✓') ? 'log-success'
               : line.includes('✗') ? 'log-error'
               : line.includes('⏳') ? 'log-warn'
               : 'log-info';
      appendLogLine(line, cls);
    });
    $logArea.scrollTop = $logArea.scrollHeight;

    // Keep polling
    if (!progressInterval) {
      progressInterval = setInterval(refreshProgress, 2000);
    }
  } else {
    if (progressInterval) {
      clearInterval(progressInterval);
      progressInterval = null;
    }
  }
}

/* ──────────────── Logging Helpers ────────────────────────────── */

function log(text, type = 'info') {
  // Remove placeholder
  const placeholder = $logArea.querySelector('.log-placeholder');
  if (placeholder) placeholder.remove();

  const cls = type === 'success' ? 'log-success'
            : type === 'error'   ? 'log-error'
            : type === 'warn'    ? 'log-warn'
            : 'log-info';

  appendLogLine(text, cls);
  $logArea.scrollTop = $logArea.scrollHeight;
}

function appendLogLine(text, cls) {
  const span = document.createElement('span');
  span.className = cls;
  span.textContent = text + '\n';
  $logArea.appendChild(span);
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}