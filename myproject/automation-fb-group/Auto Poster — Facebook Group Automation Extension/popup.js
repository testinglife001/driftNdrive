/**
 * popup.js — UI logic for the Auto Poster extension popup.
 *
 * Handles:
 *   - Loading / saving settings to chrome.storage.local
 *   - Dynamic "floating" group URL inputs (add / remove)
 *   - Fetching automobile data from Django via background.js
 *   - Triggering the posting sequence via background.js
 *   - Displaying real-time status updates
 */

"use strict";

/* ================================================================== */
/*  DOM REFERENCES                                                     */
/* ================================================================== */

const $ = (id) => document.getElementById(id);

const dom = {
  apiBaseUrl:  $("apiBaseUrl"),
  apiToken:    $("apiToken"),
  autoId:      $("autoId"),
  fetchBtn:    $("fetchBtn"),
  autoPreview: $("autoPreview"),
  autoTitle:   $("autoTitle"),
  autoMeta:    $("autoMeta"),
  autoImages:  $("autoImages"),
  groupList:   $("groupList"),
  addGroupBtn: $("addGroupBtn"),
  postDelay:   $("postDelay"),
  postBtn:     $("postBtn"),
  statusLog:   $("statusLog"),
  clearLogBtn: $("clearLogBtn"),
};

/* ================================================================== */
/*  STATE                                                              */
/* ================================================================== */

/** Fetched automobile data from the Django API. */
let currentAutoData = null;

/** Full API response including payload. */
let currentFullData = null;

/* ================================================================== */
/*  PERSISTENCE                                                        */
/* ================================================================== */

/** Load saved settings on popup open. */
async function loadSettings() {
  const data = await chrome.storage.local.get({
    apiBaseUrl: "http://localhost:8000",
    apiToken: "",
    postDelaySec: 30,
    groupUrls: [""],
  });

  dom.apiBaseUrl.value = data.apiBaseUrl;
  dom.apiToken.value   = data.apiToken;
  dom.postDelay.value  = data.postDelaySec;

  // Restore saved group URLs
  if (data.groupUrls && data.groupUrls.length > 0) {
    data.groupUrls.forEach((url) => addGroupInput(url));
  } else {
    addGroupInput();
  }
}

/** Save current settings so they persist between popup opens. */
async function saveSettings() {
  const groupUrls = getGroupUrls();
  await chrome.storage.local.set({
    apiBaseUrl: dom.apiBaseUrl.value.trim(),
    apiToken:   dom.apiToken.value.trim(),
    postDelaySec: parseInt(dom.postDelay.value, 10) || 30,
    groupUrls,
  });
}

/* ================================================================== */
/*  GROUP URL INPUTS — FLOATING COMPONENT                              */
/* ================================================================== */

/**
 * Add a new group URL input row at the bottom of the list.
 * @param {string} [value=""] - Pre-fill value.
 */
function addGroupInput(value = "") {
  const row = document.createElement("div");
  row.className = "group-item";

  const input = document.createElement("input");
  input.type  = "url";
  input.placeholder = "https://www.facebook.com/groups/…";
  input.value = value;
  input.addEventListener("input", updatePostButtonState);
  input.addEventListener("change", saveSettings);

  const removeBtn = document.createElement("button");
  removeBtn.className = "btn btn-danger btn-icon";
  removeBtn.textContent = "✕";
  removeBtn.title = "Remove this group";
  removeBtn.addEventListener("click", () => {
    row.style.transition = "opacity 0.15s, transform 0.15s";
    row.style.opacity = "0";
    row.style.transform = "translateX(20px)";
    setTimeout(() => {
      row.remove();
      // Ensure at least one input remains
      if (dom.groupList.children.length === 0) addGroupInput();
      updatePostButtonState();
      saveSettings();
    }, 150);
  });

  row.appendChild(input);
  row.appendChild(removeBtn);
  dom.groupList.appendChild(row);

  // Focus the new input
  input.focus();
}

/**
 * Collect all non-empty group URLs from the input list.
 * @returns {string[]}
 */
function getGroupUrls() {
  const inputs = dom.groupList.querySelectorAll("input[type='url']");
  const urls = [];
  inputs.forEach((inp) => {
    const v = inp.value.trim();
    if (v) urls.push(v);
  });
  return urls;
}

/* ================================================================== */
/*  FETCH AUTOMOBILE                                                   */
/* ================================================================== */

async function fetchAutomobile() {
  const apiBase = dom.apiBaseUrl.value.trim();
  const apiToken = dom.apiToken.value.trim();
  const autoId = parseInt(dom.autoId.value, 10);

  if (!apiBase) { logStatus("Error: API Base URL is required.", "error"); return; }
  if (!autoId)  { logStatus("Error: Automobile ID is required.", "error"); return; }

  dom.fetchBtn.disabled = true;
  dom.fetchBtn.textContent = "Fetching…";
  logStatus(`Fetching automobile #${autoId}…`, "info");

  try {
    const response = await chrome.runtime.sendMessage({
      action: "fetchAutomobile",
      apiBase,
      apiToken,
      autoId,
    });

    if (!response.success) {
      throw new Error(response.error || "Unknown error");
    }

    currentFullData = response.data;
    currentAutoData = response.data.automobile;

    // Show preview
    dom.autoTitle.textContent = currentAutoData.title || `Auto #${autoId}`;
    dom.autoMeta.textContent = [
      currentAutoData.year,
      currentAutoData.make,
      currentAutoData.model,
    ].filter(Boolean).join(" ") + (currentAutoData.price ? ` — $${Number(currentAutoData.price).toLocaleString()}` : "");

    const imgCount = (currentAutoData.all_image_urls || []).length;
    dom.autoImages.textContent = `📸 ${imgCount} image${imgCount !== 1 ? "s" : ""}`;

    dom.autoPreview.classList.add("visible");
    logStatus(`✓ Loaded: ${currentAutoData.title}`, "success");

    updatePostButtonState();
    saveSettings();

  } catch (err) {
    logStatus(`✗ Fetch failed: ${err.message}`, "error");
    dom.autoPreview.classList.remove("visible");
    currentAutoData = null;
    currentFullData = null;
    updatePostButtonState();
  } finally {
    dom.fetchBtn.disabled = false;
    dom.fetchBtn.textContent = "Fetch";
  }
}

/* ================================================================== */
/*  POST TO GROUPS                                                     */
/* ================================================================== */

async function postToGroups() {
  const groupUrls = getGroupUrls();
  if (groupUrls.length === 0) {
    logStatus("Error: Add at least one group URL.", "error");
    return;
  }
  if (!currentFullData) {
    logStatus("Error: Fetch an automobile first.", "error");
    return;
  }

  const delaySec = Math.max(parseInt(dom.postDelay.value, 10) || 30, 10);

  // Disable UI during posting
  dom.postBtn.disabled = true;
  dom.postBtn.textContent = "Posting…";
  dom.addGroupBtn.disabled = true;
  dom.fetchBtn.disabled = true;

  logStatus(`🚀 Starting posts to ${groupUrls.length} group(s)…`, "info");

  try {
    const response = await chrome.runtime.sendMessage({
      action: "postToGroups",
      groupUrls,
      autoData: currentFullData,
      apiBase: dom.apiBaseUrl.value.trim(),
      apiToken: dom.apiToken.value.trim(),
      delaySec,
    });

    if (response.success) {
      const succeeded = response.results.filter((r) => r.success).length;
      const failed    = response.results.length - succeeded;
      logStatus(
        `✓ Complete: ${succeeded} succeeded, ${failed} failed.`,
        failed === 0 ? "success" : "info"
      );
      response.results.forEach((r) => {
        const icon = r.success ? "✓" : "✗";
        const extra = r.clipboardFallback ? " (copied to clipboard)" : "";
        logStatus(`${icon} ${r.groupUrl} — ${r.message}${extra}`, r.success ? "success" : "error");
      });
    } else {
      logStatus(`✗ Posting failed: ${response.error}`, "error");
    }
  } catch (err) {
    logStatus(`✗ Unexpected error: ${err.message}`, "error");
  } finally {
    dom.postBtn.disabled = false;
    dom.postBtn.textContent = "🚀 Post to Groups";
    dom.addGroupBtn.disabled = false;
    dom.fetchBtn.disabled = false;
    updatePostButtonState();
  }
}

/* ================================================================== */
/*  UI HELPERS                                                         */
/* ================================================================== */

function updatePostButtonState() {
  const hasUrls = getGroupUrls().length > 0;
  const hasData = currentFullData !== null;
  dom.postBtn.disabled = !(hasUrls && hasData);
}

/**
 * Append a message to the status log panel.
 * @param {string} text
 * @param {"info"|"success"|"error"} type
 */
function logStatus(text, type = "info") {
  const entry = document.createElement("div");
  entry.className = `log-entry log-${type}`;
  const time = new Date().toLocaleTimeString();
  entry.textContent = `[${time}] ${text}`;
  dom.statusLog.appendChild(entry);
  dom.statusLog.scrollTop = dom.statusLog.scrollHeight;
}

/* ================================================================== */
/*  LISTEN FOR PROGRESS FROM BACKGROUND                                */
/* ================================================================== */

chrome.runtime.onMessage.addListener((message) => {
  if (message.action === "postProgress") {
    const { index, total, groupUrl, result } = message;
    if (groupUrl) {
      logStatus(`→ Posting ${index + 1}/${total}: ${groupUrl}`, "info");
    }
    if (result) {
      // Final results batch
    }
  }
});

/* ================================================================== */
/*  EVENT BINDINGS                                                     */
/* ================================================================== */

dom.fetchBtn.addEventListener("click", fetchAutomobile);
dom.addGroupBtn.addEventListener("click", () => {
  addGroupInput();
  saveSettings();
});
dom.postBtn.addEventListener("click", postToGroups);
dom.clearLogBtn.addEventListener("click", () => {
  dom.statusLog.innerHTML = '<div class="log-entry log-info">Log cleared.</div>';
  chrome.runtime.sendMessage({ action: "clearLogs" }).catch(() => {});
});

// Save settings on any input change
[dom.apiBaseUrl, dom.apiToken, dom.postDelay].forEach((el) => {
  el.addEventListener("change", saveSettings);
});

// Allow pressing Enter in the autoId input to trigger fetch
dom.autoId.addEventListener("keydown", (e) => {
  if (e.key === "Enter") fetchAutomobile();
});

/* ================================================================== */
/*  INIT                                                               */
/* ================================================================== */

loadSettings();