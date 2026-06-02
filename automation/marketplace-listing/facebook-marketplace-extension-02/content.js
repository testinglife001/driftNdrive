// =========================================================================
// CONTENT SCRIPT — Injected into Facebook Marketplace pages
// Handles: Form field population, dropdown selection, image upload,
//          form submission, CAPTCHA detection, human-like interaction
// =========================================================================

// ── Configuration ────────────────────────────────────────────────────────
// These will be overridden by settings from chrome.storage.local
let CONFIG = {
  typingSpeed: 80,          // milliseconds per character
  typingVariance: 40,       // random variance added to typing speed
  actionDelayMin: 1000,     // minimum delay between actions (ms)
  actionDelayMax: 3000,     // maximum delay between actions (ms)
  scrollDelay: 500,         // delay after scrolling to an element
  maxRetries: 3,            // max retries for finding an element
  retryDelay: 2000,         // delay between retries (ms)
};

// ── State ────────────────────────────────────────────────────────────────
let automationRunning = false;
let automationCancelled = false;

// ── Utility Functions ────────────────────────────────────────────────────

// Returns a random integer between min and max (inclusive)
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Returns a promise that resolves after ms milliseconds
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Returns a promise that resolves after a random delay between min and max
function randomDelay(min, max) {
  const ms = randomInt(min || CONFIG.actionDelayMin, max || CONFIG.actionDelayMax);
  return sleep(ms);
}

// Simulates human-like typing into a React-controlled input
// Uses the native value setter to bypass React's synthetic event system,
// then dispatches input and change events to trigger React's state update.
async function typeLikeHuman(element, text) {
  if (automationCancelled) return;

  // Focus the element
  element.focus();
  await sleep(randomInt(100, 300));

  // Clear existing value
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype, "value"
  )?.set || Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype, "value"
  )?.set;

  if (nativeInputValueSetter) {
    nativeInputValueSetter.call(element, "");
  } else {
    element.value = "";
  }
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
  await sleep(randomInt(100, 200));

  // Type each character with a random delay
  for (let i = 0; i < text.length; i++) {
    if (automationCancelled) return;

    const currentText = text.substring(0, i + 1);

    if (nativeInputValueSetter) {
      nativeInputValueSetter.call(element, currentText);
    } else {
      element.value = currentText;
    }

    // Dispatch events that React listens to
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));

    // Random typing delay
    const charDelay = CONFIG.typingSpeed + randomInt(-CONFIG.typingVariance, CONFIG.typingVariance);
    await sleep(Math.max(20, charDelay));
  }

  // Blur to signal completion
  await sleep(randomInt(200, 500));
  element.dispatchEvent(new Event("blur", { bubbles: true }));
}

// ── Element Finding Utilities ────────────────────────────────────────────
// Facebook's DOM is highly dynamic and uses auto-generated class names.
// We rely on aria-labels, placeholder text, role attributes, and
// structural relationships to locate form elements.

// Find an input/textarea by its aria-label (partial match)
function findByAriaLabel(labelText, tag = "input") {
  const elements = document.querySelectorAll(tag);
  for (const el of elements) {
    const ariaLabel = el.getAttribute("aria-label") || "";
    if (ariaLabel.toLowerCase().includes(labelText.toLowerCase())) {
      return el;
    }
  }
  return null;
}

// Find an input by its placeholder text (partial match)
function findByPlaceholder(placeholderText, tag = "input") {
  const elements = document.querySelectorAll(tag);
  for (const el of elements) {
    const placeholder = el.getAttribute("placeholder") || "";
    if (placeholder.toLowerCase().includes(placeholderText.toLowerCase())) {
      return el;
    }
  }
  return null;
}

// Find a label element by its text content, then find the associated input
// FIX: Added missing parentheses around the parameter
function findInputByLabel(labelText) {
  const labels = document.querySelectorAll("label");
  for (const label of labels) {
    if (label.textContent.toLowerCase().includes(labelText.toLowerCase())) {
      // Try 'for' attribute
      const forId = label.getAttribute("for");
      if (forId) {
        const input = document.getElementById(forId);
        if (input) return input;
      }
      // Try sibling or child input
      const input = label.querySelector("input, textarea");
      if (input) return input;
      // Try next sibling
      const nextSibling = label.nextElementSibling;
      if (nextSibling && (nextSibling.tagName === "INPUT" || nextSibling.tagName === "TEXTAREA")) {
        return nextSibling;
      }
    }
  }
  return null;
}

// Find an element by text content within a specific tag
function findByText(text, tag = "div", parent = document) {
  const elements = parent.querySelectorAll(tag);
  for (const el of elements) {
    // Direct text content only (not including children)
    const directText = Array.from(el.childNodes)
      .filter(node => node.nodeType === Node.TEXT_NODE)
      .map(node => node.textContent.trim())
      .join(" ");
    if (directText.toLowerCase().includes(text.toLowerCase())) {
      return el;
    }
  }
  return null;
}

// Find a button by its text content
function findButton(text) {
  const buttons = document.querySelectorAll('button, [role="button"]');
  for (const btn of buttons) {
    if (btn.textContent.trim().toLowerCase().includes(text.toLowerCase())) {
      return btn;
    }
  }
  return null;
}

// Find a form element using multiple strategies with retry
async function findElement(strategies, retries = CONFIG.maxRetries) {
  for (let attempt = 0; attempt < retries; attempt++) {
    for (const strategy of strategies) {
      let element = null;
      switch (strategy.type) {
        case "aria-label":
          element = findByAriaLabel(strategy.text, strategy.tag || "input");
          break;
        case "placeholder":
          element = findByPlaceholder(strategy.text, strategy.tag || "input");
          break;
        case "label":
          element = findInputByLabel(strategy.text);
          break;
        case "text":
          element = findByText(strategy.text, strategy.tag || "div");
          break;
        case "css":
          element = document.querySelector(strategy.selector);
          break;
        // FIX: Wrapped case block in curly braces to properly scope 'const result'
        case "xpath": {
          const result = document.evaluate(
            strategy.xpath, document, null,
            XPathResult.FIRST_ORDERED_NODE_TYPE, null
          );
          element = result.singleNodeValue;
          break;
        }
      }
      if (element) return element;
    }
    if (attempt < retries - 1) {
      console.log(`[Content] Element not found, retrying... (${attempt + 1}/${retries})`);
      await sleep(CONFIG.retryDelay);
    }
  }
  return null;
}

// ── Scroll element into view ─────────────────────────────────────────────
async function scrollIntoView(element) {
  element.scrollIntoView({ behavior: "smooth", block: "center" });
  await sleep(CONFIG.scrollDelay);
}

// ── CAPTCHA Detection ────────────────────────────────────────────────────
function detectCaptcha() {
  // Check for reCAPTCHA
  const recaptchaIframe = document.querySelector('iframe[src*="recaptcha"]');
  if (recaptchaIframe) return true;

  // Check for hCaptcha
  const hcaptchaIframe = document.querySelector('iframe[src*="hcaptcha"]');
  if (hcaptchaIframe) return true;

  // Check for Facebook's own challenge page
  const challengeElements = document.querySelectorAll(
    '[data-testid="captcha"], .captcha, #captcha'
  );
  if (challengeElements.length > 0) return true;

  // Check for suspicious text content
  const body = document.body.textContent.toLowerCase();
  const captchaKeywords = ["verify your identity", "security check", "prove you're human"];
  for (const keyword of captchaKeywords) {
    if (body.includes(keyword)) return true;
  }

  return false;
}

// ── Image Upload ─────────────────────────────────────────────────────────
// This is the most critical and tricky part of the automation.
// Facebook uses a file input for photo uploads. We need to:
// 1. Convert base64 image data (from background.js) into File objects
// 2. Use the DataTransfer API to create a FileList
// 3. Set the file input's files property
// 4. Dispatch the change event to trigger Facebook's upload handler

function base64ToFile(base64Data, filename, mimeType) {
  // Remove the data URL prefix if present (e.g., "data:image/jpeg;base64,")
  const base64Raw = base64Data.includes(",") ? base64Data.split(",")[1] : base64Data;

  // Decode base64 to binary
  const byteString = atob(base64Raw);

  // Create ArrayBuffer from binary string
  const arrayBuffer = new ArrayBuffer(byteString.length);
  const uint8Array = new Uint8Array(arrayBuffer);
  for (let i = 0; i < byteString.length; i++) {
    uint8Array[i] = byteString.charCodeAt(i);
  }

  // Create a Blob from the ArrayBuffer
  const blob = new Blob([arrayBuffer], { type: mimeType });

  // Create and return a File object (which extends Blob with name and lastModified)
  const file = new File([blob], filename, {
    type: mimeType,
    lastModified: Date.now(),
  });

  return file;
}

// Upload a single image or a batch of images by setting files on the
// Facebook Marketplace photo upload file input.
async function uploadPhotosToFacebook(images) {
  // images is an array of { base64, filename, label, mimeType }
  console.log(`[Content] Starting photo upload for ${images.length} images...`);

  // ── Strategy 1: Find the hidden file input ──────────────────────────
  let fileInput = null;

  // Try finding by accept attribute
  const imageInputs = document.querySelectorAll('input[type="file"][accept*="image"]');
  if (imageInputs.length > 0) {
    fileInput = imageInputs[0];
    console.log("[Content] Found file input by accept attribute.");
  }

  // Try finding by the marketplace photo section
  if (!fileInput) {
    const photoSection = document.querySelector(
      '[data-testid="marketplace_photo_uploader"], ' +
      '[aria-label*="photo"], ' +
      '[aria-label*="Photo"]'
    );
    if (photoSection) {
      const inputInPhotoSection = photoSection.querySelector('input[type="file"]');
      if (inputInPhotoSection) {
        fileInput = inputInPhotoSection;
        console.log("[Content] Found file input inside photo section.");
      }
    }
  }

  // Last resort: any file input
  if (!fileInput) {
    const allFileInputs = document.querySelectorAll('input[type="file"]');
    if (allFileInputs.length > 0) {
      fileInput = allFileInputs[0];
      console.log("[Content] Using first file input found on page (last resort).");
    }
  }

  if (!fileInput) {
    throw new Error(
      "Could not find any file input for photo uploads. " +
      "Facebook may have changed their form structure. " +
      "Try clicking the 'Add Photos' area first."
    );
  }

  // Scroll to the photo upload area
  await scrollIntoView(fileInput);
  await randomDelay(500, 1000);

  // Upload images one at a time or in small batches.
  const isMultiple = fileInput.hasAttribute("multiple");

  if (isMultiple && images.length > 1) {
    // Upload all images at once using DataTransfer
    const dataTransfer = new DataTransfer();

    for (const img of images) {
      try {
        const file = base64ToFile(img.base64, img.filename, img.mimeType);
        dataTransfer.items.add(file);
        console.log(`[Content] Prepared file: ${img.filename} (${(file.size / 1024).toFixed(1)} KB)`);
      } catch (e) {
        console.error(`[Content] Failed to create file for ${img.filename}:`, e);
      }
    }

    // Set the files on the input
    fileInput.files = dataTransfer.files;

    // Dispatch events that Facebook's React app listens to
    fileInput.dispatchEvent(new Event("change", { bubbles: true }));
    fileInput.dispatchEvent(new Event("input", { bubbles: true }));

    console.log(`[Content] Uploaded ${dataTransfer.files.length} images via DataTransfer.`);
  } else {
    // Upload images one by one
    for (let i = 0; i < images.length; i++) {
      if (automationCancelled) return;

      const img = images[i];
      try {
        const file = base64ToFile(img.base64, img.filename, img.mimeType);
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);

        fileInput.files = dataTransfer.files;
        fileInput.dispatchEvent(new Event("change", { bubbles: true }));
        fileInput.dispatchEvent(new Event("input", { bubbles: true }));

        console.log(`[Content] Uploaded image ${i + 1}/${images.length}: ${img.filename}`);

        // Wait for the upload to process before adding the next one
        await randomDelay(1500, 3000);
      } catch (e) {
        console.error(`[Content] Failed to upload image ${img.filename}:`, e);
      }
    }
  }

  // Wait for all uploads to finish processing
  await sleep(3000);

  // ── Strategy 2: If file input approach didn't trigger uploads, ──────
  // try the drag-and-drop approach on the photo upload drop zone.
  const uploadedThumbnails = document.querySelectorAll(
    '[data-testid="marketplace_photo_uploader"] img, ' +
    '.photo-upload-area img, ' +
    '[aria-label*="photo"] img'
  );

  if (uploadedThumbnails.length === 0 && images.length > 0) {
    console.log("[Content] File input didn't trigger upload. Trying drag-and-drop approach...");
    await tryDragAndDropUpload(images);
  }
}

// Alternative upload strategy: Simulate drag-and-drop on the upload area
async function tryDragAndDropUpload(images) {
  // Find the drop zone
  const dropZone = document.querySelector(
    '[data-testid="marketplace_photo_uploader"], ' +
    '[aria-label*="Add photo"], ' +
    '[aria-label*="photo"] div[role="button"], ' +
    '.x1lliihq'  // Facebook's photo area class (unstable)
  );

  if (!dropZone) {
    console.error("[Content] Could not find photo drop zone for drag-and-drop.");
    return;
  }

  await scrollIntoView(dropZone);
  await randomDelay(500, 1000);

  // Create File objects
  const files = images.map(img => base64ToFile(img.base64, img.filename, img.mimeType));

  // Create a DataTransfer object for the drag event
  const dataTransfer = new DataTransfer();
  files.forEach(file => dataTransfer.items.add(file));

  // Dispatch drag events
  const dragEnterEvent = new DragEvent("dragenter", {
    bubbles: true,
    cancelable: true,
    dataTransfer: dataTransfer,
  });

  const dragOverEvent = new DragEvent("dragover", {
    bubbles: true,
    cancelable: true,
    dataTransfer: dataTransfer,
  });

  const dropEvent = new DragEvent("drop", {
    bubbles: true,
    cancelable: true,
    dataTransfer: dataTransfer,
  });

  dropZone.dispatchEvent(dragEnterEvent);
  await sleep(200);
  dropZone.dispatchEvent(dragOverEvent);
  await sleep(200);
  dropZone.dispatchEvent(dropEvent);

  console.log("[Content] Drag-and-drop upload dispatched.");
  await sleep(3000);
}

// ── Dropdown Selection ───────────────────────────────────────────────────
// Facebook uses custom dropdown components (not native <select> elements).
async function selectDropdownOption(dropdownTrigger, optionText) {
  if (automationCancelled) return;

  // Click to open the dropdown
  await scrollIntoView(dropdownTrigger);
  dropdownTrigger.click();
  await randomDelay(800, 1500);

  // Find the option in the now-open dropdown menu
  const optionSelectors = [
    `[role="option"]`,
    `[role="menuitem"]`,
    `[role="listbox"] [role="option"]`,
    `li a`,
    `[data-testid*="option"]`,
  ];

  let optionElement = null;

  for (const selector of optionSelectors) {
    const options = document.querySelectorAll(selector);
    for (const opt of options) {
      if (opt.textContent.trim().toLowerCase().includes(optionText.toLowerCase())) {
        optionElement = opt;
        break;
      }
    }
    if (optionElement) break;
  }

  if (!optionElement) {
    // Try a broader search: any visible text element in a dropdown container
    const allVisible = document.querySelectorAll(
      '[role="listbox"] *, [role="menu"] *, [role="dialog"] *'
    );
    for (const el of allVisible) {
      if (el.textContent.trim().toLowerCase() === optionText.toLowerCase()) {
        optionElement = el;
        break;
      }
    }
  }

  if (optionElement) {
    await scrollIntoView(optionElement);
    await randomDelay(300, 600);
    optionElement.click();
    console.log(`[Content] Selected dropdown option: ${optionText}`);
    await randomDelay(500, 1000);
  } else {
    console.warn(`[Content] Could not find dropdown option: ${optionText}`);
    // Close the dropdown by pressing Escape
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await sleep(500);
  }
}

// ── Form Field Filling ───────────────────────────────────────────────────

async function fillTitle(title) {
  console.log(`[Content] Filling title: ${title}`);

  const titleInput = await findElement([
    { type: "aria-label", text: "title" },
    { type: "placeholder", text: "title" },
    { type: "label", text: "title" },
    { type: "aria-label", text: "Listing title" },
    { type: "placeholder", text: "What are you selling?" },
    { type: "css", selector: 'input[name="title"]' },
  ]);

  if (titleInput) {
    await scrollIntoView(titleInput);
    await typeLikeHuman(titleInput, title);
    console.log("[Content] Title filled.");
  } else {
    console.warn("[Content] Title input not found.");
  }
}

async function fillPrice(price) {
  const priceStr = String(price);
  console.log(`[Content] Filling price: ${priceStr}`);

  const priceInput = await findElement([
    { type: "aria-label", text: "price" },
    { type: "placeholder", text: "price" },
    { type: "label", text: "price" },
    { type: "aria-label", text: "Price" },
    { type: "css", selector: 'input[name="price"]' },
    { type: "css", selector: 'input[aria-label*="Price"]' },
  ]);

  if (priceInput) {
    await scrollIntoView(priceInput);
    await typeLikeHuman(priceInput, priceStr);
    console.log("[Content] Price filled.");
  } else {
    console.warn("[Content] Price input not found.");
  }
}

async function selectCategory(category) {
  console.log(`[Content] Selecting category: ${category}`);

  const categoryTrigger = await findElement([
    { type: "aria-label", text: "vehicle type" },
    { type: "aria-label", text: "category" },
    { type: "aria-label", text: "type" },
    { type: "text", text: "Vehicle Type", tag: "label" },
    { type: "text", text: "Category", tag: "label" },
    { type: "css", selector: '[aria-label*="Vehicle type"]' },
  ]);

  if (categoryTrigger) {
    const clickable = categoryTrigger.closest('[role="combobox"]') ||
                      categoryTrigger.nextElementSibling ||
                      categoryTrigger;

    await selectDropdownOption(clickable, category);
  } else {
    console.warn("[Content] Category dropdown not found.");
  }
}

async function selectYear(year) {
  console.log(`[Content] Selecting year: ${year}`);

  const yearTrigger = await findElement([
    { type: "aria-label", text: "year" },
    { type: "text", text: "Year", tag: "label" },
    { type: "css", selector: '[aria-label*="Year"]' },
    { type: "placeholder", text: "year" },
  ]);

  if (yearTrigger) {
    const clickable = yearTrigger.closest('[role="combobox"]') ||
                      yearTrigger.nextElementSibling ||
                      yearTrigger;

    await selectDropdownOption(clickable, String(year));
  } else {
    console.warn("[Content] Year dropdown not found.");
  }
}

async function fillMake(make) {
  console.log(`[Content] Filling make: ${make}`);

  const makeInput = await findElement([
    { type: "aria-label", text: "make" },
    { type: "placeholder", text: "make" },
    { type: "label", text: "make" },
    { type: "aria-label", text: "Make" },
    { type: "css", selector: 'input[name="make"]' },
  ]);

  if (makeInput) {
    await scrollIntoView(makeInput);
    await typeLikeHuman(makeInput, make);
  } else {
    // Try as a dropdown
    const makeTrigger = await findElement([
      { type: "text", text: "Make", tag: "label" },
    ]);
    if (makeTrigger) {
      const clickable = makeTrigger.closest('[role="combobox"]') ||
                        makeTrigger.nextElementSibling ||
                        makeTrigger;
      await selectDropdownOption(clickable, make);
    } else {
      console.warn("[Content] Make input not found.");
    }
  }
}

async function fillModel(model) {
  console.log(`[Content] Filling model: ${model}`);

  const modelInput = await findElement([
    { type: "aria-label", text: "model" },
    { type: "placeholder", text: "model" },
    { type: "label", text: "model" },
    { type: "css", selector: 'input[name="model"]' },
  ]);

  if (modelInput) {
    await scrollIntoView(modelInput);
    await typeLikeHuman(modelInput, model);
  } else {
    console.warn("[Content] Model input not found.");
  }
}

async function fillDescription(description) {
  console.log(`[Content] Filling description (${description.length} chars)`);

  const descInput = await findElement([
    { type: "aria-label", text: "description", tag: "textarea" },
    { type: "placeholder", text: "description", tag: "textarea" },
    { type: "label", text: "description" },
    { type: "aria-label", text: "Describe your vehicle", tag: "textarea" },
    { type: "placeholder", text: "Tell us about your vehicle", tag: "textarea" },
    { type: "css", selector: "textarea" },
  ]);

  if (descInput) {
    await scrollIntoView(descInput);
    await typeLikeHuman(descInput, description);
    console.log("[Content] Description filled.");
  } else {
    console.warn("[Content] Description textarea not found.");
  }
}

async function fillLocation(location) {
  console.log(`[Content] Filling location: ${location}`);

  const locationInput = await findElement([
    { type: "aria-label", text: "location" },
    { type: "placeholder", text: "location" },
    { type: "label", text: "location" },
    { type: "aria-label", text: "Location" },
    { type: "css", selector: 'input[aria-label*="Location"]' },
    { type: "placeholder", text: "Enter city or ZIP" },
  ]);

  if (locationInput) {
    await scrollIntoView(locationInput);
    await typeLikeHuman(locationInput, location);

    // Wait for location suggestions to appear
    await sleep(1500);

    // Click the first suggestion
    const firstSuggestion = document.querySelector(
      '[role="listbox"] [role="option"], ' +
      '.location-suggestion, ' +
      '[data-testid*="location"] li'
    );

    if (firstSuggestion) {
      firstSuggestion.click();
      console.log("[Content] Selected location suggestion.");
      await randomDelay(500, 1000);
    } else {
      // Press Enter to confirm
      locationInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      await sleep(500);
    }
  } else {
    console.warn("[Content] Location input not found.");
  }
}

async function addTags(tags) {
  console.log(`[Content] Adding tags: ${tags.join(", ")}`);

  const tagsInput = await findElement([
    { type: "aria-label", text: "tags" },
    { type: "placeholder", text: "tags" },
    { type: "label", text: "tags" },
    { type: "aria-label", text: "Tags" },
    { type: "css", selector: 'input[aria-label*="tag"]' },
  ]);

  if (tagsInput) {
    await scrollIntoView(tagsInput);

    for (const tag of tags) {
      if (automationCancelled) return;
      await typeLikeHuman(tagsInput, tag);
      await sleep(300);
      // Press Enter or comma to confirm the tag
      tagsInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      await randomDelay(500, 1000);
    }
  } else {
    console.warn("[Content] Tags input not found. Tags may be optional.");
  }
}

// ── Form Submission ──────────────────────────────────────────────────────

async function submitForm() {
  console.log("[Content] Looking for Publish/Next button...");

  const publishBtn = await findElement([
    { type: "text", text: "Publish", tag: "button" },
    { type: "text", text: "Post", tag: "button" },
    { type: "text", text: "Next", tag: "button" },
    { type: "text", text: "List Item", tag: "button" },
    { type: "aria-label", text: "Publish" },
    { type: "css", selector: '[aria-label="Publish"]' },
    { type: "css", selector: 'button[type="submit"]' },
  ]);

  if (publishBtn) {
    await scrollIntoView(publishBtn);
    await randomDelay(1000, 2000);
    publishBtn.click();
    console.log("[Content] Submit button clicked.");
    await sleep(3000);
    return true;
  } else {
    console.error("[Content] Submit button not found.");
    return false;
  }
}

// ── Multi-step Form Navigation ───────────────────────────────────────────

async function navigateToNextStep() {
  const nextBtn = findButton("Next") || findButton("Continue");
  if (nextBtn) {
    await scrollIntoView(nextBtn);
    await randomDelay(500, 1000);
    nextBtn.click();
    await sleep(2000);
    return true;
  }
  return false;
}

// ── Main Automation Flow ─────────────────────────────────────────────────

async function runAutomation(data) {
  try {
    console.log("[Content] Starting automation for:", data.title);
    automationRunning = true;
    automationCancelled = false;

    // Wait for the page to be fully loaded
    await sleep(2000);

    // Check for CAPTCHA before starting
    if (detectCaptcha()) {
      console.warn("[Content] CAPTCHA detected before automation started!");
      chrome.runtime.sendMessage({ type: "CAPTCHA_DETECTED" });
      automationRunning = false;
      return;
    }

    // ── Step 1: Upload Photos ──
    console.log("[Content] Step 1: Uploading photos...");
    if (data.images && data.images.length > 0) {
      await uploadPhotosToFacebook(data.images);
    }
    await randomDelay();

    // ── Step 2: Select Category ──
    console.log("[Content] Step 2: Selecting category...");
    if (data.category) {
      await selectCategory(data.category);
    }
    await randomDelay();

    // ── Step 3: Navigate to next step if multi-step form ──
    await navigateToNextStep();

    // ── Step 4: Fill Year ──
    console.log("[Content] Step 4: Selecting year...");
    if (data.year) {
      await selectYear(data.year);
    }
    await randomDelay();

    // ── Step 5: Fill Make ──
    console.log("[Content] Step 5: Filling make...");
    if (data.make) {
      await fillMake(data.make);
    }
    await randomDelay();

    // ── Step 6: Fill Model ──
    console.log("[Content] Step 6: Filling model...");
    if (data.model) {
      await fillModel(data.model);
    }
    await randomDelay();

    // ── Step 7: Navigate to next step if needed ──
    await navigateToNextStep();

    // ── Step 8: Fill Title ──
    console.log("[Content] Step 8: Filling title...");
    if (data.title) {
      await fillTitle(data.title);
    }
    await randomDelay();

    // ── Step 9: Fill Price ──
    console.log("[Content] Step 9: Filling price...");
    if (data.price) {
      await fillPrice(data.price);
    }
    await randomDelay();

    // ── Step 10: Fill Description ──
    console.log("[Content] Step 10: Filling description...");
    if (data.description) {
      await fillDescription(data.description);
    }
    await randomDelay();

    // ── Step 11: Fill Location ──
    console.log("[Content] Step 11: Filling location...");
    if (data.location) {
      await fillLocation(data.location);
    }
    await randomDelay();

    // ── Step 12: Add Tags ──
    console.log("[Content] Step 12: Adding tags...");
    if (data.tags && data.tags.length > 0) {
      await addTags(data.tags);
    }
    await randomDelay();

    // ── Step 13: Final CAPTCHA check ──
    if (detectCaptcha()) {
      console.warn("[Content] CAPTCHA detected before submission!");
      chrome.runtime.sendMessage({ type: "CAPTCHA_DETECTED" });
      automationRunning = false;
      return;
    }

    // ── Step 14: Submit the form ──
    console.log("[Content] Step 14: Submitting form...");
    const submitted = await submitForm();

    // ── Step 15: Handle multi-step submission ──
    if (submitted) {
      await sleep(2000);

      const confirmBtn = findButton("Publish") || findButton("Post") || findButton("Confirm");
      if (confirmBtn) {
        await scrollIntoView(confirmBtn);
        await randomDelay(1000, 2000);
        confirmBtn.click();
        console.log("[Content] Confirmation button clicked.");
        await sleep(3000);
      }
    }

    // ── Step 16: Report success ──
    if (!automationCancelled) {
      console.log("[Content] Automation completed successfully!");
      chrome.runtime.sendMessage({ type: "AUTOMATION_COMPLETE" });
    }

  } catch (error) {
    console.error("[Content] Automation error:", error);

    // Check if error is due to CAPTCHA
    if (detectCaptcha()) {
      chrome.runtime.sendMessage({ type: "CAPTCHA_DETECTED" });
    } else {
      chrome.runtime.sendMessage({
        type: "AUTOMATION_ERROR",
        error: error.message,
      });
    }
  } finally {
    automationRunning = false;
  }
}

// ── Load Settings from Storage ───────────────────────────────────────────
async function loadConfig() {
  return new Promise((resolve) => {
    chrome.storage.local.get(
      ["typingSpeed", "delayMin", "delayMax"],
      (data) => {
        if (data.typingSpeed) CONFIG.typingSpeed = data.typingSpeed;
        if (data.delayMin) CONFIG.actionDelayMin = data.delayMin;
        if (data.delayMax) CONFIG.actionDelayMax = data.delayMax;
        resolve();
      }
    );
  });
}

// ── Message Listener ─────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "START_AUTOMATION") {
    console.log("[Content] Received automation data:", message.data);

    // Load settings, then start automation
    loadConfig().then(() => {
      runAutomation(message.data);
    });

    sendResponse({ received: true });
    return true;
  }

  if (message.type === "CANCEL_AUTOMATION") {
    console.log("[Content] Automation cancelled by user.");
    automationCancelled = true;
    automationRunning = false;
    sendResponse({ cancelled: true });
    return true;
  }

  if (message.type === "PING") {
    // Used by background.js to check if content script is loaded
    sendResponse({ pong: true });
    return true;
  }
});

// ── Notify background that content script is ready ───────────────────────
chrome.runtime.sendMessage({ type: "CONTENT_SCRIPT_READY" });

console.log("[Content] AutoMarket Lister content script loaded on Facebook Marketplace.");