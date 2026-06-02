/**
 * content.js — Injected into Facebook group pages.
 *
 * Waits for a "postToGroup" message from the background script,
 * then simulates user actions to create a post with text and images.
 *
 * Flow:
 *  1. Signal readiness to background.
 *  2. On "postToGroup" command:
 *     a. Detect if the user is logged in.
 *     b. Click "Create post" to open the composer modal.
 *     c. Type the formatted automobile text into the contenteditable editor.
 *     d. Upload images via the hidden file input + DataTransfer trick.
 *     e. Click the "Post" button.
 *     f. Verify submission or detect approval/disabled states.
 *     g. Fallback: copy text to clipboard if automation fails.
 */

/* ──────────────────────── Constants ──────────────────────────── */

const POST_SUBMIT_TIMEOUT = 30000;     // 30 s wait for post confirmation
const ELEMENT_WAIT_TIMEOUT = 15000;    // 15 s wait for each DOM element
const IMAGE_UPLOAD_WAIT    = 8000;     // 8 s wait per image to process
const TYPING_CHUNK_SIZE    = 50;       // Characters per simulated typing chunk
const TYPING_DELAY_MS      = 30;       // Delay between typing chunks (ms)

/**
 * Selector strategies — Facebook changes their DOM frequently.
 * Each key maps to an array of CSS selectors tried in order.
 */
const SELECTORS = {
  // The "Create post" trigger in the group feed
  createPostTrigger: [
    '[aria-label="Create post"]',
    '[data-pagelet="GroupFeed"] [role="button"]',
    'div[role="main"] div[role="button"][tabindex="0"]'
  ],
  // The composer modal dialog
  postModal: [
    '[role="dialog"][aria-label="Create post"]',
    '[role="dialog"][aria-label="Post"]',
    'div[role="dialog"]'
  ],
  // The contenteditable text area inside the modal
  postTextbox: [
    '[role="dialog"] [contenteditable="true"][role="textbox"]',
    '[role="dialog"] [contenteditable="true"]',
    '[aria-label="Create post"] [contenteditable="true"]',
    '[contenteditable="true"][aria-label="Post"]'
  ],
  // The "Photo/video" attachment button
  photoButton: [
    '[role="dialog"] [aria-label="Photo/video"]',
    '[role="dialog"] [data-testid="media-attachment-button"]',
    '[role="dialog"] a[aria-label*="Photo"]'
  ],
  // Hidden file input for image upload
  fileInput: [
    'input[type="file"][accept*="image"]',
    'input[type="file"][accept*="video"]'
  ],
  // The submit / "Post" button inside the modal
  postButton: [
    '[role="dialog"] div[role="button"][aria-label="Post"]',
    '[role="dialog"] [aria-label="Post"]',
    '[role="dialog"] span[id*="post-button"]'
  ],
  // Indicators that posting requires admin approval
  approvalIndicator: [
    '[role="dialog"] span[contains(text(),"approval")]',
    '[role="dialog"] span[contains(text(),"pending")]',
    '[role="dialog"] div[data-testid="approval-required"]'
  ],
  // Login prompt / not-logged-in indicator
  loginIndicator: [
    '[data-testid="login_form"]',
    'form[action*="login"]',
    '#login_form'
  ]
};

/* ──────────────────────── State ──────────────────────────────── */

let isPosting = false;

/* ──────────────── Signal Readiness to Background ─────────────── */

// Let the background service worker know this content script is loaded and ready.
chrome.runtime.sendMessage({ action: 'contentScriptReady' }).catch(() => {
  // The background may not be listening yet — that's OK.
});

/* ──────────────────── Message Listener ───────────────────────── */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'postToGroup') {
    if (isPosting) {
      sendResponse({ success: false, message: 'Already posting in this tab' });
      return false;
    }

    isPosting = true;
    handlePostToGroup(message.autoData, message.imageDataList)
      .then(sendResponse)
      .catch(err => sendResponse({ success: false, message: err.message }))
      .finally(() => { isPosting = false; });

    return true; // keep the message channel open for async response
  }
});

/* ──────────────── Main Posting Flow ──────────────────────────── */

async function handlePostToGroup(autoData, imageDataList) {

  // ── Step 0: Check login state ──
  if (isLoggedInOut()) {
    return { success: false, message: 'Not logged into Facebook. Please log in first.' };
  }

  // ── Step 1: Click "Create post" to open the modal ──
  const trigger = await findElement(SELECTORS.createPostTrigger, ELEMENT_WAIT_TIMEOUT);
  if (!trigger) {
    return await fallbackClipboard(autoData, 'Could not find "Create post" button. Group may not allow posting.');
  }
  trigger.click();
  await randomDelay(2000, 3500);

  // ── Step 2: Wait for the modal / composer ──
  const modal = await findElement(SELECTORS.postModal, ELEMENT_WAIT_TIMEOUT);
  if (!modal) {
    return await fallbackClipboard(autoData, 'Composer modal did not appear.');
  }

  // ── Step 3: Focus the text editor and type content ──
  const textbox = await findElement(SELECTORS.postTextbox, ELEMENT_WAIT_TIMEOUT, modal);
  if (!textbox) {
    return await fallbackClipboard(autoData, 'Could not find the post text editor.');
  }

  const postText = formatAutoPost(autoData);
  textbox.focus();
  await randomDelay(300, 600);

  // Type text in chunks to appear more natural and avoid React state desync
  await typeTextChunked(textbox, postText);
  await randomDelay(1000, 2000);

  // ── Step 4: Upload images (if any) ──
  if (imageDataList && imageDataList.length > 0) {
    const uploadResult = await uploadImages(imageDataList, modal);
    if (!uploadResult.success) {
      // Image upload failed — continue without images (text is already in place)
      console.warn('[AutoPoster] Image upload failed:', uploadResult.message);
    }
  }

  // ── Step 5: Click the "Post" button ──
  const postButton = await findElement(SELECTORS.postButton, ELEMENT_WAIT_TIMEOUT, modal);
  if (!postButton) {
    return await fallbackClipboard(autoData, 'Could not find the "Post" button.');
  }

  // Check if post button is disabled
  if (postButton.getAttribute('aria-disabled') === 'true') {
    return await fallbackClipboard(autoData, 'Post button is disabled. The group may require admin approval or you may lack permission.');
  }

  postButton.click();

  // ── Step 6: Wait for confirmation or error ──
  await randomDelay(3000, 5000);

  // Check if the modal disappeared (post was likely submitted)
  const modalGone = !document.querySelector(SELECTORS.postModal.join(','));
  if (modalGone) {
    return { success: true, message: 'Post submitted successfully.' };
  }

  // Check for approval message
  if (await detectApprovalRequirement()) {
    return { success: true, message: 'Post submitted — pending admin approval.' };
  }

  // Check for error messages in the modal
  const errorMsg = detectErrorInModal(modal);
  if (errorMsg) {
    return await fallbackClipboard(autoData, `Facebook error: ${errorMsg}`);
  }

  // If modal is still open but no error detected, it might still be processing
  await randomDelay(3000, 5000);
  const modalStillGone = !document.querySelector(SELECTORS.postModal.join(','));
  if (modalStillGone) {
    return { success: true, message: 'Post submitted (delayed confirmation).' };
  }

  return await fallbackClipboard(autoData, 'Could not confirm post submission. Modal remained open.');
}

/* ──────────────── Text Input Helpers ─────────────────────────── */

/**
 * Type text into a contenteditable div using document.execCommand.
 * This is the most reliable method for React-managed contenteditable elements
 * because it fires the same event sequence as real keyboard input.
 */
async function typeTextChunked(element, text) {
  // Try execCommand first
  const success = document.execCommand('insertText', false, text);
  if (success) {
    // Dispatch input event to ensure React picks up the change
    element.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }

  // Fallback: type in chunks with delays
  element.focus();
  for (let i = 0; i < text.length; i += TYPING_CHUNK_SIZE) {
    const chunk = text.substring(i, i + TYPING_CHUNK_SIZE);
    document.execCommand('insertText', false, chunk);
    element.dispatchEvent(new Event('input', { bubbles: true }));
    await delay(TYPING_DELAY_MS);
  }
}

/* ──────────────── Image Upload Helpers ───────────────────────── */

/**
 * Upload images to the Facebook post composer.
 *
 * Strategy:
 *  1. Click the "Photo/video" button to ensure the hidden file input is in the DOM.
 *  2. Locate the file input element.
 *  3. Convert base64 imageData → Blob → File objects.
 *  4. Use DataTransfer to set the file input's files property.
 *  5. Dispatch the 'change' event so Facebook's JS processes the upload.
 */
async function uploadImages(imageDataList, modalRoot) {
  try {
    // Click the photo button to activate the file input
    const photoBtn = await findElement(SELECTORS.photoButton, 5000, modalRoot);
    if (photoBtn) {
      photoBtn.click();
      await randomDelay(1000, 2000);
    }

    // Find the file input
    const fileInput = await findElement(SELECTORS.fileInput, 5000);
    if (!fileInput) {
      return { success: false, message: 'File input not found in DOM.' };
    }

    // Build File objects from the base64 image data
    const files = [];
    for (const imgData of imageDataList) {
      try {
        const blob = base64ToBlob(imgData.base64, imgData.contentType);
        const fileName = imgData.originalUrl
          ? imgData.originalUrl.split('/').pop().split('?')[0] || 'image.jpg'
          : 'image.jpg';
        const file = new File([blob], fileName, { type: imgData.contentType });
        files.push(file);
      } catch (err) {
        console.warn('[AutoPoster] Failed to create File from image data:', err);
      }
    }

    if (files.length === 0) {
      return { success: false, message: 'No valid image files could be created.' };
    }

    // Use DataTransfer to assign files to the input
    const dataTransfer = new DataTransfer();
    files.forEach(f => dataTransfer.items.add(f));
    fileInput.files = dataTransfer.files;

    // Dispatch change event so Facebook's handler picks up the new files
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));

    // Wait for images to be processed by Facebook
    await delay(IMAGE_UPLOAD_WAIT * Math.min(files.length, 3));

    return { success: true, message: `${files.length} image(s) uploaded.` };

  } catch (err) {
    return { success: false, message: `Image upload error: ${err.message}` };
  }
}

/**
 * Convert a base64 string (without data: prefix) to a Blob.
 */
function base64ToBlob(base64, contentType) {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return new Blob([bytes], { type: contentType });
}

/* ──────────────── Detection Helpers ──────────────────────────── */

/**
 * Check if the user is NOT logged in.
 */
function isLoggedInOut() {
  for (const sel of SELECTORS.loginIndicator) {
    if (document.querySelector(sel)) return true;
  }
  return false;
}

/**
 * Detect if the group requires admin approval for posts.
 */
async function detectApprovalRequirement() {
  for (const sel of SELECTORS.approvalIndicator) {
    const el = document.querySelector(sel);
    if (el) return true;
  }
  // Also check page text for common phrases
  const bodyText = document.body.innerText.toLowerCase();
  const phrases = ['pending approval', 'requires admin approval', 'will be reviewed', 'awaiting approval'];
  return phrases.some(p => bodyText.includes(p));
}

/**
 * Detect error messages inside the composer modal.
 */
function detectErrorInModal(modalRoot) {
  if (!modalRoot) return null;
  // Look for red/error styled elements
  const errorEls = modalRoot.querySelectorAll('[style*="color: rgb(240, 40, 40)"], [style*="color:red"], [role="alert"]');
  for (const el of errorEls) {
    if (el.textContent.trim()) return el.textContent.trim();
  }
  // Check for common Facebook error banners
  const banners = modalRoot.querySelectorAll('[data-testid], [role="alert"]');
  for (const b of banners) {
    const txt = b.textContent.toLowerCase();
    if (txt.includes('error') || txt.includes('could not') || txt.includes('try again') || txt.includes('not allowed')) {
      return b.textContent.trim();
    }
  }
  return null;
}

/* ──────────────── Fallback: Clipboard Copy ───────────────────── */

/**
 * If automation fails, copy the formatted post text to the clipboard
 * so the user can manually paste it.
 */
async function fallbackClipboard(autoData, reason) {
  const postText = formatAutoPost(autoData);

  try {
    await navigator.clipboard.writeText(postText);
    return {
      success: false,
      message: `${reason} Post content copied to clipboard — paste it manually.`
    };
  } catch {
    // Clipboard API might fail in some contexts; try execCommand as last resort
    const textarea = document.createElement('textarea');
    textarea.value = postText;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);

    return {
      success: false,
      message: `${reason} Post content copied to clipboard — paste it manually.`
    };
  }
}

/* ──────────────── Format Automobile as Post ──────────────────── */

function formatAutoPost(data) {
  let post = `🚗 ${data.title || 'Automobile Listing'}\n\n`;

  if (data.make)   post += `✨ Make: ${data.make}\n`;
  if (data.brand)  post += `🏷️ Brand: ${data.brand}\n`;
  if (data.model)  post += `📋 Model: ${data.model}\n`;
  if (data.price)  post += `💰 Price: $${Number(data.price).toLocaleString()}\n`;

  if (data.features) {
    post += `\n⭐ Features:\n`;
    const features = data.features.split(',').map(f => f.trim()).filter(Boolean);
    features.forEach(f => { post += `  • ${f}\n`; });
  }

  if (data.description) {
    post += `\n📝 ${data.description}\n`;
  }

  // Append image URLs so they show as link previews if image upload fails
  if (data.images && Array.isArray(data.images)) {
    post += '\n📸 Images:\n';
    data.images.forEach(img => {
      const url = typeof img === 'string' ? img : img.url;
      if (url) post += `${url}\n`;
    });
  } else if (data.image && typeof data.image === 'string') {
    post += `\n📸 ${data.image}\n`;
  }

  return post.trim();
}

/* ──────────────── Element Finding Utility ────────────────────── */

/**
 * Try each selector in the list until an element is found.
 * Retries periodically until the timeout expires.
 *
 * @param {string[]} selectorList  — Array of CSS selectors to try in order.
 * @param {number}   timeout       — Maximum wait time in ms.
 * @param {Element}  root          — Search root (defaults to document).
 * @returns {Promise<Element|null>}
 */
async function findElement(selectorList, timeout = 10000, root = document) {
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    for (const sel of selectorList) {
      try {
        const el = root.querySelector(sel);
        if (el) return el;
      } catch {
        // Invalid selector — skip
      }
    }
    await delay(500);
  }

  return null;
}

/* ──────────────── Delay Helpers ──────────────────────────────── */

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function randomDelay(minMs, maxMs) {
  const ms = minMs + Math.random() * (maxMs - minMs);
  return delay(ms);
}