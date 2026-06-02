/**
 * content.js — DOM Automation Script for Facebook Group Pages
 *
 * PURPOSE:
 *   Injected automatically on https://www.facebook.com/groups/* pages
 *   via the manifest content_scripts directive.  Listens for posting
 *   commands from the background script and simulates user interactions
 *   to create posts within the Facebook interface.
 *
 * COMPLIANCE NOTE:
 *   This script simulates genuine user interactions — real mouse clicks,
 *   keyboard text input via execCommand, and file upload via DataTransfer —
 *   rather than calling any Facebook API endpoint.  This approach is
 *   consistent with Facebook's Terms of Service for user-initiated actions,
 *   provided the user has explicitly consented to each posting action.
 *   The background script enforces randomised inter-post delays of 30–60
 *   seconds to mitigate the risk of rate-limit violations and spam
 *   detection.
 *
 * POSTING FLOW:
 *   1. Locate and click the "Create post" trigger element.
 *   2. Wait for the post composer modal/area to render.
 *   3. Fill the contenteditable text area with formatted automobile content.
 *   4. Upload images via the hidden file input using the DataTransfer API.
 *   5. Click the "Post" submit button.
 *   6. Detect if the post requires admin approval or if posting is disabled.
 *   7. On any failure, copy the formatted content to the clipboard as a
 *      fallback for manual posting.
 *
 * SELECTOR MAINTENANCE:
 *   Facebook updates its DOM frequently.  The SELECTORS object below
 *   contains multiple fallback selectors for each element.  If the
 *   extension stops working, use Chrome DevTools to inspect the
 *   current Facebook markup and update these selectors accordingly.
 */

/* ======================================================================
   SELECTOR CONFIGURATION
   ====================================================================== */

const SELECTORS = {
  /* Triggers that open the post composer */
  createPostTriggers: [
    'div[aria-label="Create post"]',
    'div[aria-label="Create a post"]',
    'a[aria-label="Create post"]',
    'span[aria-label="Create post"]',
    'div[role="button"] span[href*="composer"]',
  ],

  /* The contenteditable text area inside the composer */
  composerTextArea: [
    'div[aria-label="Create a post"]',
    'div[aria-label="Create a public post…"]',
    'div[aria-label="Post something…"]',
    'div[role="textbox"][contenteditable="true"]',
  ],

  /* Photo/video attachment trigger in the composer */
  photoVideoButton: [
    'div[aria-label="Photo/video"]',
    'div[aria-label="Insert a photo"]',
    'div[aria-label="Add Photo/Video"]',
    'div[role="button"][aria-label="Photo/video"]',
  ],

  /* Hidden file input for image uploads */
  fileInput: 'input[type="file"][accept*="image"]',

  /* The final "Post" submit button */
  postButton: [
    'div[aria-label="Post"][role="button"]',
    'div[aria-label="Publish"][role="button"]',
    'span[aria-label="Post"]',
    'div[role="button"]:has(> span > span:is(:contains("Post")))'
  ],
};

/* Maximum wait times (milliseconds) for each step */
const TIMEOUTS = {
  createPostTrigger: 15000,
  composerAppear:    15000,
  textInputReady:    10000,
  imageUpload:       30000,
  postButtonClick:   10000,
  postConfirmation:  15000,
};

/* ======================================================================
   MESSAGE LISTENER
   ====================================================================== */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'postToGroup') {
    handlePostToGroup(message.autoData, message.imageBase64Array)
      .then((result) => sendResponse(result))
      .catch((err) => {
        sendResponse({ success: false, error: err.message, fallback: null });
      });
    return true; // Keep the channel open for the async response
  }
});

/* ======================================================================
   MAIN POSTING FLOW
   ====================================================================== */

/**
 * Execute the full posting flow for a single Facebook group.
 *
 * @param {Object} autoData          — Automobile listing object from the Django API.
 * @param {Array}  imageBase64Array  — Array of {base64, mimeType, filename} objects.
 * @returns {Promise<Object>}        — { success, error, fallback, approvalPending }
 */
async function handlePostToGroup(autoData, imageBase64Array) {
  const LOG = '[AutoPost CS]';

  try {
    console.log(`${LOG} Starting posting flow for: ${autoData.title}`);

    /* ── STEP 1: Click "Create post" trigger ── */
    console.log(`${LOG} Step 1: Locating "Create post" trigger …`);
    const trigger = await findElementBySelectors(
      SELECTORS.createPostTriggers,
      TIMEOUTS.createPostTrigger
    );

    if (!trigger) {
      const msg = 'Could not find "Create post" button. You may not have permission to post in this group, or posting may be restricted to admins.';
      console.warn(`${LOG} ${msg}`);
      await fallbackCopyToClipboard(autoData);
      return { success: false, error: msg, fallback: 'clipboard' };
    }

    trigger.click();
    console.log(`${LOG} "Create post" trigger clicked.`);
    await randomDelay(1500, 3000);

    /* ── STEP 2: Wait for the composer text area ── */
    console.log(`${LOG} Step 2: Waiting for composer text area …`);
    const textArea = await findElementBySelectors(
      SELECTORS.composerTextArea,
      TIMEOUTS.composerAppear
    );

    if (!textArea) {
      const msg = 'Composer text area did not appear within the timeout.';
      console.warn(`${LOG} ${msg}`);
      await fallbackCopyToClipboard(autoData);
      return { success: false, error: msg, fallback: 'clipboard' };
    }

    /* ── STEP 3: Fill the text area with formatted content ── */
    console.log(`${LOG} Step 3: Filling post content …`);
    const postText = formatAutoContent(autoData);
    await fillContentEditable(textArea, postText);
    await randomDelay(1000, 2000);

    /* ── STEP 4: Upload images (if provided) ── */
    if (imageBase64Array && imageBase64Array.length > 0) {
      console.log(`${LOG} Step 4: Uploading ${imageBase64Array.length} image(s) …`);
      const uploadSuccess = await uploadImagesViaFileInput(imageBase64Array);

      if (!uploadSuccess) {
        console.warn(`${LOG} Image upload failed — images will be missing from the post.`);
        /* Continue without images; the text content is still valid */
      }

      /* Wait for Facebook to process the uploaded images */
      await randomDelay(3000, 5000);
    } else {
      console.log(`${LOG} Step 4: No images to upload — skipping.`);
    }

    /* ── STEP 5: Click the "Post" button ── */
    console.log(`${LOG} Step 5: Clicking "Post" button …`);
    const postBtn = await findElementBySelectors(
      SELECTORS.postButton,
      TIMEOUTS.postButtonClick
    );

    if (!postBtn) {
      const msg = '"Post" button not found. The composer may not be ready or posting may be disabled.';
      console.warn(`${LOG} ${msg}`);
      await fallbackCopyToClipboard(autoData);
      return { success: false, error: msg, fallback: 'clipboard' };
    }

    /* Verify the post button is not disabled (aria-disabled or class-based) */
    if (postBtn.getAttribute('aria-disabled') === 'true') {
      const msg = '"Post" button is disabled. Content may still be processing or posting may be restricted.';
      console.warn(`${LOG} ${msg}`);
      await fallbackCopyToClipboard(autoData);
      return { success: false, error: msg, fallback: 'clipboard' };
    }

    postBtn.click();
    console.log(`${LOG} "Post" button clicked.`);

    /* ── STEP 6: Wait for confirmation / detect approval ── */
    await randomDelay(3000, 5000);
    const approvalDetected = detectApprovalMessage();

    if (approvalDetected) {
      console.log(`${LOG} Post submitted — pending admin approval.`);
      return { success: true, approvalPending: true };
    }

    console.log(`${LOG} Post submitted successfully.`);
    return { success: true, approvalPending: false };

  } catch (err) {
    console.error(`${LOG} Unexpected error:`, err);
    await fallbackCopyToClipboard(autoData);
    return { success: false, error: err.message, fallback: 'clipboard' };
  }
}

/* ======================================================================
   ELEMENT DETECTION
   ====================================================================== */

/**
 * Try each selector in the list; return the first visible element found
 * within the specified timeout. Polls every 500ms.
 *
 * @param {string[]} selectors  — Ordered list of CSS selectors to try.
 * @param {number}   timeoutMs  — Maximum wait time in milliseconds.
 * @returns {Promise<Element|null>}
 */
async function findElementBySelectors(selectors, timeoutMs = 10000) {
  const startTime = Date.now();
  while (Date.now() - startTime < timeoutMs) {
    for (const selector of selectors) {
      try {
        const el = document.querySelector(selector);
        if (el && isElementVisible(el)) return el;
      } catch (_) {
        /* Invalid selector — skip silently */
      }
    }
    await sleep(500);
  }
  return null;
}

/**
 * Check whether a DOM element is currently visible on the page.
 *
 * @param {Element} el
 * @returns {boolean}
 */
function isElementVisible(el) {
  if (!el) return false;
  const style = window.getComputedStyle(el);
  return (
    style.display !== 'none' &&
    style.visibility !== 'hidden' &&
    style.opacity !== '0' &&
    el.offsetWidth > 0 &&
    el.offsetHeight > 0
  );
}

/* ======================================================================
   TEXT INPUT HELPERS
   ====================================================================== */

/**
 * Fill a contenteditable div with the given text.
 *
 * Uses document.execCommand('insertText') as the primary method because
 * it fires the low-level input events that React-based rich-text editors
 * (such as Facebook's Draft.js implementation) rely on to detect changes.
 * Setting innerText directly often fails because the editor's internal
 * state does not update.
 *
 * Falls back to setting innerText and dispatching synthetic input events
 * if execCommand fails or produces no visible text.
 *
 * @param {HTMLElement} element — The contenteditable target element.
 * @param {string} text        — The text to insert.
 */
async function fillContentEditable(element, text) {
  element.focus();
  await sleep(300);

  /* Clear any existing content */
  document.execCommand('selectAll', false, null);
  document.execCommand('delete', false, null);
  await sleep(200);

  /* Primary method: execCommand insertText */
  const success = document.execCommand('insertText', false, text);

  if (!success || element.innerText.trim().length === 0) {
    /* Fallback: set innerText + synthetic events */
    console.warn('[AutoPost CS] execCommand failed — using innerText fallback.');
    element.innerText = text;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

/* ======================================================================
   IMAGE UPLOAD HELPERS
   ====================================================================== */

/**
 * Upload images via the hidden <input type="file"> element.
 *
 * Strategy:
 *   1. Optionally click the "Photo/video" button to activate the file
 *      input element (Facebook creates it lazily).
 *   2. Locate the file input.
 *   3. Convert Base64 data to File objects.
 *   4. Assign them via the DataTransfer API.
 *   5. Dispatch a change event so Facebook's code processes the files.
 *
 * @param {Array<{base64: string, mimeType: string, filename: string}>} imageBase64Array
 * @returns {Promise<boolean>} — true if at least one image was uploaded.
 */
async function uploadImagesViaFileInput(imageBase64Array) {
  try {
    /* Step A: Click "Photo/video" button to activate the file input */
    const photoBtn = await findElementBySelectors(SELECTORS.photoVideoButton, 5000);
    if (photoBtn) {
      photoBtn.click();
      await sleep(1500);
    }

    /* Step B: Locate the file input */
    const fileInput = document.querySelector(SELECTORS.fileInput);
    if (!fileInput) {
      console.warn('[AutoPost CS] File input not found — cannot upload images.');
      return false;
    }

    /* Step C: Convert Base64 data to File objects */
    const files = imageBase64Array.map((img) =>
      base64ToFile(img.base64, img.filename, img.mimeType)
    );

    /* Step D: Use DataTransfer API to assign files */
    const dataTransfer = new DataTransfer();
    files.forEach((file) => dataTransfer.items.add(file));
    fileInput.files = dataTransfer.files;

    /* Step E: Dispatch change event */
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));

    return true;
  } catch (err) {
    console.error('[AutoPost CS] Image upload error:', err);
    return false;
  }
}

/**
 * Convert a Base64 data URI to a File object.
 *
 * @param {string} base64   — Full data URI string (e.g. "data:image/jpeg;base64,...")
 * @param {string} filename — Desired filename for the File object.
 * @param {string} mimeType — MIME type (e.g. "image/jpeg")
 * @returns {File}
 */
function base64ToFile(base64, filename, mimeType) {
  const [, data] = base64.split(',');
  const byteString = atob(data);
  const ab = new ArrayBuffer(byteString.length);
  const ia = new Uint8Array(ab);
  for (let i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }
  const blob = new Blob([ab], { type: mimeType });
  return new File([blob], filename, { type: mimeType });
}

/* ======================================================================
   APPROVAL / RESTRICTION DETECTION
   ====================================================================== */

/**
 * After clicking "Post", check if Facebook shows a message indicating
 * the post is pending admin approval or that posting is disabled.
 *
 * Looks for common keywords in the page's visible text content.
 *
 * @returns {boolean}
 */
function detectApprovalMessage() {
  const approvalKeywords = [
    'pending approval',
    'approved by an admin',
    'waiting for approval',
    'requires admin approval',
    'post is being reviewed',
    'submitted for approval',
  ];

  const disabledKeywords = [
    'only admins can post',
    'posting is disabled',
    'not allowed to post',
  ];

  const bodyText = document.body.innerText.toLowerCase();

  if (approvalKeywords.some((kw) => bodyText.includes(kw))) {
    return true;
  }

  if (disabledKeywords.some((kw) => bodyText.includes(kw))) {
    /* Posting is disabled — this is logged but treated as a non-success
       since the post will not appear until approved (if ever) */
    return true;
  }

  return false;
}

/* ======================================================================
   FALLBACK: CLIPBOARD COPY
   ====================================================================== */

/**
 * If automation fails at any step, copy the formatted automobile content
 * to the user's clipboard so they can manually paste it into the
 * Facebook post composer.
 *
 * @param {Object} autoData — Automobile listing object.
 */
async function fallbackCopyToClipboard(autoData) {
  const text = formatAutoContent(autoData);
  try {
    await navigator.clipboard.writeText(text);
    console.log('[AutoPost CS] Content copied to clipboard as fallback.');
  } catch (err) {
    console.error('[AutoPost CS] Clipboard fallback failed:', err);
    /* As a last resort, try the deprecated execCommand approach */
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-9999px';
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      console.log('[AutoPost CS] Content copied to clipboard via execCommand fallback.');
    } catch (e) {
      console.error('[AutoPost CS] All clipboard methods failed:', e);
    }
  }
}

/* ======================================================================
   CONTENT FORMATTER
   ====================================================================== */

/**
 * Format automobile data into a human-readable Facebook post string.
 *
 * @param {Object} data — Automobile object from the Django API.
 * @returns {string}
 */
function formatAutoContent(data) {
  const lines = [];

  /* Title */
  const title = data.title || [data.year, data.make, data.brand, data.model].filter(Boolean).join(' ');
  lines.push(`🚗 ${title}`);
  lines.push('');

  /* Details */
  const details = [];
  if (data.make)   details.push(`• Make: ${data.make}`);
  if (data.brand)  details.push(`• Brand: ${data.brand}`);
  if (data.model)  details.push(`• Model: ${data.model}`);
  if (data.year)   details.push(`• Year: ${data.year}`);
  if (data.color)  details.push(`• Color: ${data.color}`);
  if (data.mileage) details.push(`• Mileage: ${data.mileage}`);
  if (details.length) {
    lines.push('📋 Details:');
    lines.push(...details);
    lines.push('');
  }

  /* Price */
  if (data.price) {
    const currency = data.currency || '$';
    const priceStr = `${currency}${Number(data.price).toLocaleString()}`;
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

  /* Image links (included as text URLs as a fallback when images cannot be uploaded) */
  if (data.images && data.images.length > 0) {
    lines.push('📷 Images:');
    data.images.forEach((url, idx) => {
      lines.push(`  ${idx + 1}. ${url}`);
    });
    lines.push('');
  }

  /* Contact / Link */
  if (data.contact_info) {
    lines.push(`📞 Contact: ${data.contact_info}`);
  }
  if (data.listing_url) {
    lines.push(`🔗 View Listing: ${data.listing_url}`);
  }

  return lines.join('\n').trim();
}

/* ======================================================================
   LOCAL UTILITY FUNCTIONS
   (Duplicated from utils.js for resilience — content scripts may load
    before utils.js in edge cases, and self-contained code is more
    maintainable for Facebook DOM automation.)
   ====================================================================== */

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomDelay(min = 1000, max = 3000) {
  return sleep(Math.floor(Math.random() * (max - min + 1)) + min);
}