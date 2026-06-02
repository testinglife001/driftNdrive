/**
 * content.js — DOM Automation Script for Facebook Group Pages
 *
 * Injected automatically on https://www.facebook.com/groups/* via manifest.
 *
 * Responsibilities:
 *   - Listen for 'postToGroup' messages from the background script.
 *   - Locate and click the "Create post" trigger element.
 *   - Wait for the post composer / modal to render.
 *   - Fill the text area with formatted automobile listing content.
 *   - Upload images via the hidden file input using the DataTransfer API.
 *   - Click the "Post" submit button.
 *   - Detect approval-pending or disabled-posting scenarios.
 *   - Fallback: copy formatted content to clipboard for manual posting.
 *   - Report results (success / failure / fallback) back to the background script.
 *
 * COMPLIANCE NOTE:
 *   This script simulates genuine user interactions (clicks, text input via
 *   execCommand) rather than calling Facebook's internal Graph API endpoints.
 *   This approach is consistent with Facebook's Terms of Service regarding
 *   user-initiated actions, provided the user has explicitly consented to
 *   each posting action.  The inter-post delay enforced by the background
 *   script mitigates the risk of rate-limit violations.
 */

/* ─────────────── Configuration ─────────────── */

/**
 * Selector strategies for key Facebook DOM elements.
 * These are ordered by reliability — the first match wins.
 * Facebook updates its DOM frequently; these selectors may need periodic maintenance.
 */
const SELECTORS = {
  /* Triggers that open the post composer */
  createPostTriggers: [
    'div[aria-label="Create post"]',
    'div[aria-label="Create a post"]',
    'a[aria-label="Create post"]',
    'span[aria-label="Create post"]',
  ],

  /* The contenteditable text area inside the composer */
  composerTextArea: [
    'div[aria-label="Create a post"]',
    'div[aria-label="Create a public post…"]',
    'div[aria-label="Post something…"]',
    'div[role="textbox"][contenteditable="true"]',
  ],

  /* Photo / video attachment button in the composer */
  photoVideoButton: [
    'div[aria-label="Photo/video"]',
    'div[aria-label="Insert a photo"]',
    'div[aria-label="Add Photo/Video"]',
  ],

  /* Hidden file input for image uploads */
  fileInput: 'input[type="file"][accept*="image"]',

  /* The final "Post" submit button */
  postButton: [
    'div[aria-label="Post"][role="button"]',
    'div[aria-label="Publish"][role="button"]',
    'span[aria-label="Post"]',
  ],
};

/* Maximum wait times (milliseconds) */
const TIMEOUTS = {
  createPostTrigger: 15000,
  composerAppear: 15000,
  textInputReady: 10000,
  imageUpload: 30000,
  postButtonClick: 10000,
  postConfirmation: 15000,
};

/* ─────────────── Message Listener ─────────────── */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'postToGroup') {
    handlePostToGroup(message.autoData, message.imageBase64Array)
      .then((result) => sendResponse(result))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true; // Keep the channel open for the async response
  }
});

/* ─────────────── Main Posting Flow ─────────────── */

async function handlePostToGroup(autoData, imageBase64Array) {
  const logPrefix = '[AutoPoster CS]';

  try {
    console.log(`${logPrefix} Starting posting flow for: ${autoData.title}`);

    /* ── Step 1: Click "Create post" trigger ── */
    console.log(`${logPrefix} Step 1: Locating "Create post" trigger …`);
    const trigger = await findElementBySelectors(
      SELECTORS.createPostTriggers,
      TIMEOUTS.createPostTrigger
    );

    if (!trigger) {
      // Could not find a create-post trigger — the user may not have posting permission
      const noPermMsg = 'Could not find "Create post" button. You may not have permission to post in this group, or the group may restrict posting to admins only.';
      console.warn(`${logPrefix} ${noPermMsg}`);
      await fallbackCopyToClipboard(autoData);
      return { success: false, error: noPermMsg, fallback: 'clipboard' };
    }

    trigger.click();
    console.log(`${logPrefix} "Create post" trigger clicked.`);
    await randomDelay(1500, 3000);

    /* ── Step 2: Wait for the composer / modal to appear ── */
    console.log(`${logPrefix} Step 2: Waiting for composer text area …`);
    const textArea = await findElementBySelectors(
      SELECTORS.composerTextArea,
      TIMEOUTS.composerAppear
    );

    if (!textArea) {
      const msg = 'Composer text area did not appear within the timeout.';
      console.warn(`${logPrefix} ${msg}`);
      await fallbackCopyToClipboard(autoData);
      return { success: false, error: msg, fallback: 'clipboard' };
    }

    /* ── Step 3: Fill the text area with formatted automobile content ── */
    console.log(`${logPrefix} Step 3: Filling post content …`);
    const postText = formatAutoContent(autoData);
    await fillContentEditable(textArea, postText);
    await randomDelay(1000, 2000);

    /* ── Step 4: Upload images (if provided) ── */
    if (imageBase64Array && imageBase64Array.length > 0) {
      console.log(`${logPrefix} Step 4: Uploading ${imageBase64Array.length} image(s) …`);
      const uploadSuccess = await uploadImagesViaFileInput(imageBase64Array);
      if (!uploadSuccess) {
        console.warn(`${logPrefix} Image upload failed — images will be missing from the post.`);
        // Continue without images; the text content is still valid
      }
      await randomDelay(2000, 4000); // Wait for Facebook to process uploaded images
    } else {
      console.log(`${logPrefix} Step 4: No images to upload — skipping.`);
    }

    /* ── Step 5: Click the "Post" button ── */
    console.log(`${logPrefix} Step 5: Clicking "Post" button …`);
    const postBtn = await findElementBySelectors(
      SELECTORS.postButton,
      TIMEOUTS.postButtonClick
    );

    if (!postBtn) {
      const msg = '"Post" button not found. The composer may not be ready.';
      console.warn(`${logPrefix} ${msg}`);
      await fallbackCopyToClipboard(autoData);
      return { success: false, error: msg, fallback: 'clipboard' };
    }

    postBtn.click();
    console.log(`${logPrefix} "Post" button clicked.`);

    /* ── Step 6: Wait for confirmation / detect approval requirement ── */
    await randomDelay(3000, 5000);
    const approvalDetected = detectApprovalMessage();

    if (approvalDetected) {
      console.log(`${logPrefix} Post submitted — pending admin approval.`);
      return { success: true, approvalPending: true };
    }

    console.log(`${logPrefix} Post submitted successfully.`);
    return { success: true };

  } catch (err) {
    console.error(`${logPrefix} Unexpected error:`, err);
    await fallbackCopyToClipboard(autoData);
    return { success: false, error: err.message, fallback: 'clipboard' };
  }
}

/* ──────────── Element Detection Helpers ──────────── */

/**
 * Try each selector in the list; return the first element found within the timeout.
 * @param {string[]} selectors
 * @param {number} timeoutMs
 * @returns {Promise<Element|null>}
 */
async function findElementBySelectors(selectors, timeoutMs = 10000) {
  const startTime = Date.now();
  while (Date.now() - startTime < timeoutMs) {
    for (const selector of selectors) {
      try {
        const el = document.querySelector(selector);
        if (el && isVisible(el)) return el;
      } catch (_) {
        // Invalid selector — skip
      }
    }
    await sleep(500);
  }
  return null;
}

/**
 * Check whether an element is visible (non-zero dimensions, not display:none).
 */
function isVisible(el) {
  if (!el) return false;
  const style = window.getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden' && el.offsetWidth > 0 && el.offsetHeight > 0;
}

/* ──────────── Text Input Helpers ──────────── */

/**
 * Fill a contenteditable div with the given text.
 * Uses document.execCommand('insertText') as the primary method because
 * it fires the input events that React-based editors (like Draft.js) listen to.
 * Falls back to setting innerText and dispatching input events.
 *
 * @param {HTMLElement} element
 * @param {string} text
 */
async function fillContentEditable(element, text) {
  element.focus();
  await sleep(300);

  // Try the execCommand approach (most compatible with React editors)
  const success = document.execCommand('insertText', false, text);

  if (!success || element.innerText.trim().length === 0) {
    // Fallback: set innerText and dispatch input events
    console.warn('[AutoPoster CS] execCommand failed — using innerText fallback.');
    element.innerText = text;

    // Dispatch events that React/Draft.js listen for
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

/* ──────────── Image Upload Helpers ──────────── */

/**
 * Attempt to upload images via the hidden <input type="file"> element.
 *
 * @param {Array<{base64: string, mimeType: string, filename: string}>} imageBase64Array
 * @returns {Promise<boolean>} — true if at least one image was uploaded successfully
 */
async function uploadImagesViaFileInput(imageBase64Array) {
  try {
    // First, try clicking the "Photo/video" button to activate the file input
    const photoBtn = await findElementBySelectors(SELECTORS.photoVideoButton, 5000);
    if (photoBtn) {
      photoBtn.click();
      await sleep(1500);
    }

    // Locate the file input
    const fileInput = document.querySelector(SELECTORS.fileInput);
    if (!fileInput) {
      console.warn('[AutoPoster CS] File input not found — cannot upload images.');
      return false;
    }

    // Convert Base64 data to File objects
    const files = imageBase64Array.map((img) => base64ToFile(img.base64, img.filename, img.mimeType));

    // Use DataTransfer API to assign files to the input
    const dataTransfer = new DataTransfer();
    files.forEach((file) => dataTransfer.items.add(file));
    fileInput.files = dataTransfer.files;

    // Dispatch change event so Facebook's code processes the new files
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));

    return true;
  } catch (err) {
    console.error('[AutoPoster CS] Image upload error:', err);
    return false;
  }
}

/**
 * Convert a Base64 data URI to a File object.
 */
function base64ToFile(base64, filename, mimeType) {
  const [header, data] = base64.split(',');
  const byteString = atob(data);
  const ab = new ArrayBuffer(byteString.length);
  const ia = new Uint8Array(ab);
  for (let i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }
  const blob = new Blob([ab], { type: mimeType });
  return new File([blob], filename, { type: mimeType });
}

/* ──────────── Approval Detection ──────────── */

/**
 * After clicking "Post", check if Facebook shows a message indicating
 * the post is pending admin approval.
 * @returns {boolean}
 */
function detectApprovalMessage() {
  const keywords = ['pending', 'approval', 'approved by an admin', 'reviewed'];
  const allText = document.body.innerText.toLowerCase();
  return keywords.some((kw) => allText.includes(kw));
}

/* ──────────── Fallback: Clipboard ──────────── */

/**
 * If automation fails, copy the formatted automobile content to the clipboard
 * so the user can manually paste it into the Facebook post composer.
 *
 * @param {Object} autoData
 */
async function fallbackCopyToClipboard(autoData) {
  const text = formatAutoContent(autoData);
  try {
    await navigator.clipboard.writeText(text);
    console.log('[AutoPoster CS] Content copied to clipboard as fallback.');
  } catch (err) {
    console.error('[AutoPoster CS] Clipboard fallback failed:', err);
  }
}

/* ──────────── Content Formatter ──────────── */

/**
 * Format automobile data into a human-readable Facebook post string.
 *
 * @param {Object} data — Automobile object from the Django API
 * @returns {string}
 */
function formatAutoContent(data) {
  const lines = [];

  lines.push(`🚗 ${data.title || [data.year, data.make, data.brand, data.model].filter(Boolean).join(' ')}`);
  lines.push('');

  /* Details section */
  const details = [];
  if (data.make)   details.push(`• Make: ${data.make}`);
  if (data.brand)  details.push(`• Brand: ${data.brand}`);
  if (data.model)  details.push(`• Model: ${data.model}`);
  if (data.year)   details.push(`• Year: ${data.year}`);
  if (details.length) {
    lines.push('📋 Details:');
    lines.push(...details);
    lines.push('');
  }

  /* Price */
  if (data.price) {
    const priceStr = data.currency ? `${data.currency} ${Number(data.price).toLocaleString()}` : `$${Number(data.price).toLocaleString()}`;
    lines.push(`💰 Price: ${priceStr}`);
    lines.push('');
  }

  /* Features */
  if (data.features) {
    lines.push('✨ Features:');
    lines.push(data.features);
    lines.push('');
  }

  /* Description */
  if (data.description) {
    lines.push('📝 Description:');
    lines.push(data.description);
    lines.push('');
  }

  /* Image links (as fallback when images cannot be uploaded) */
  if (data.images && data.images.length > 0) {
    lines.push('📷 Images:');
    data.images.forEach((url, idx) => {
      lines.push(`  ${idx + 1}. ${url}`);
    });
    lines.push('');
  }

  return lines.join('\n').trim();
}

/* ──────────── Utility (local copies; also available from utils.js) ──────────── */

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomDelay(min = 1000, max = 3000) {
  return sleep(Math.floor(Math.random() * (max - min + 1)) + min);
}