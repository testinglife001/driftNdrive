// ================================================================
// content/content.js — Content Script (ISOLATED world)
// ================================================================
// This script is injected into facebook.com/marketplace/* pages.
// It runs in Chrome's ISOLATED world (has access to chrome.* APIs
// but NOT to the page's JS globals like React internals).
//
// Strategy:
//   1. Inject `injected.js` into the MAIN world so it can call
//      React's native value setters and create File objects that
//      Facebook's code will accept.
//   2. Communicate with injected.js via CustomEvent on window.
//   3. Communicate with background.js via chrome.runtime.sendMessage.
//   4. Orchestrate the fill-flow with human-like random delays.
// ================================================================

/* ---------- state ---------- */
let isRunning = false;
let mainWorldReady = false;
let pendingResolve = null; // for command-response pattern
let commandCounter = 0;

/* ---------- inject MAIN-world script ---------- */
function injectMainWorldScript() {
  if (document.querySelector('[data-fb-auto-injected="true"]')) {
    mainWorldReady = true;
    return;
  }
  const script = document.createElement("script");
  script.src = chrome.runtime.getURL("content/injected.js");
  script.setAttribute("data-fb-auto-injected", "true");
  script.onload = () => {
    script.remove();
    mainWorldReady = true;
  };
  (document.head || document.documentElement).appendChild(script);
}

injectMainWorldScript();

/* ---------- command-response helper ---------- */
/**
 * Send a command to the injected MAIN-world script and wait for a response.
 * Uses CustomEvents for same-window communication.
 */
function sendCommand(command, data = {}, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const id = `cmd_${++commandCounter}_${Date.now()}`;
    const timer = setTimeout(
      () => reject(new Error(`Command "${command}" timed out`)),
      timeoutMs
    );

    function onResponse(e) {
      if (e.detail && e.detail.id === id) {
        window.removeEventListener("fb-auto-response", onResponse);
        clearTimeout(timer);
        resolve(e.detail);
      }
    }
    window.addEventListener("fb-auto-response", onResponse);
    window.dispatchEvent(
      new CustomEvent("fb-auto-command", {
        detail: { id, command, ...data },
      })
    );
  });
}

/* ---------- delay helpers ---------- */
function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
function randomDelay(minMs, maxMs) {
  return delay(minMs + Math.random() * (maxMs - minMs));
}

/* ---------- progress reporting ---------- */
function reportProgress(step, detail) {
  chrome.runtime.sendMessage({
    action: "progressUpdate",
    step,
    detail,
  });
}

/* ---------- CAPTCHA detection ---------- */
function detectCaptcha() {
  const indicators = [
    'iframe[src*="captcha"]',
    'iframe[src*="recaptcha"]',
    'iframe[src*="hcaptcha"]',
    '[data-captcha]',
    'div[id*="captcha"]',
    // Facebook-specific security check
    'div[role="main"] >> text="Security Check"',
  ];
  for (const sel of indicators) {
    if (document.querySelector(sel)) return true;
  }
  // Also check page text for common CAPTCHA phrases
  const bodyText = document.body.innerText || "";
  if (
    bodyText.includes("Security check") ||
    bodyText.includes("verify your identity") ||
    bodyText.includes("Please confirm") ||
    bodyText.includes("We need to make sure")
  ) {
    return true;
  }
  return false;
}

/* ---------- wait for element ---------- */
/**
 * Poll until a CSS selector finds at least one matching element.
 * Returns the first match.
 */
async function waitForElement(selector, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const el = document.querySelector(selector);
    if (el) return el;
    await delay(400);
  }
  return null;
}

/**
 * Wait for element using multiple selector strategies.
 * Tries each selector in order, returns first match.
 */
async function waitForAnyElement(selectors, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) return { element: el, matchedSelector: sel };
    }
    await delay(400);
  }
  return null;
}

/* ================================================================
   MAIN AUTOMATION FLOW
   ================================================================ */

async function runAutomation(payload) {
  const { automobile, marketplace, images, settings } = payload;
  const minD = settings.minDelayMs || 800;
  const maxD = settings.maxDelayMs || 3000;

  try {
    // ------ Step 1: Wait for page to be ready ------
    reportProgress("injecting", "Waiting for Facebook page to load…");

    // Wait for the form area to appear
    await delay(2000);

    // ------ Step 2: CAPTCHA check ------
    reportProgress("captcha_check", "Checking for CAPTCHA…");
    if (detectCaptcha()) {
      reportProgress(
        "captcha_detected",
        "⚠️ CAPTCHA detected! Please solve it manually, then press Resume in the popup."
      );
      chrome.runtime.sendMessage({
        action: "automationError",
        error:
          "CAPTCHA detected. Solve it on the Facebook page, then try again.",
      });
      return;
    }

    // ------ Step 3: Fill Title ------
    reportProgress("filling_title", `Filling title: ${automobile.title}`);
    await sendCommand("fillInput", {
      selectors: [
        'input[aria-label="Title"]',
        'input[placeholder*="title" i]',
        'input[name="title"]',
        'label[aria-label="Title"] input',
        // Facebook sometimes uses translated labels
        'input[aria-label*="title" i]',
        'input[aria-label*="Title" i]',
      ],
      value: automobile.title || `${automobile.make} ${automobile.model} ${automobile.year}`,
      typingDelay: { min: settings.typingDelayMin, max: settings.typingDelayMax },
    });
    await randomDelay(minD, maxD);

    // ------ Step 4: Fill Price ------
    if (marketplace.price != null) {
      reportProgress("filling_price", `Filling price: ${marketplace.price}`);
      await sendCommand("fillInput", {
        selectors: [
          'input[aria-label="Price"]',
          'input[placeholder*="price" i]',
          'input[name="price"]',
          'input[aria-label*="Price" i]',
          'input[inputmode="numeric"]', // price inputs are often numeric
        ],
        value: String(marketplace.price),
        typingDelay: { min: 20, max: 60 }, // faster for numbers
      });
      await randomDelay(minD, maxD);
    }

    // ------ Step 5: Select Category / Vehicle Type ------
    if (marketplace.vehicle_type) {
      reportProgress(
        "filling_category",
        `Selecting vehicle type: ${marketplace.vehicle_type}`
      );
      await sendCommand("selectDropdown", {
        triggerSelectors: [
          'label[aria-label*="Vehicle type" i]',
          'label[aria-label*="Category" i]',
          '[data-testid*="vehicle_type"]',
          'div[role="combobox"][aria-label*="type" i]',
          // Fallback: look for label text
        ],
        optionText: marketplace.vehicle_type,
      });
      await randomDelay(minD, maxD);
    }

    // ------ Step 6: Select Year ------
    if (automobile.year) {
      reportProgress("filling_year", `Selecting year: ${automobile.year}`);
      await sendCommand("selectDropdown", {
        triggerSelectors: [
          'label[aria-label*="Year" i]',
          '[data-testid*="year"]',
          'div[role="combobox"][aria-label*="Year" i]',
          'select[name="year"]',
        ],
        optionText: String(automobile.year),
      });
      await randomDelay(minD, maxD);
    }

    // ------ Step 7: Select Make ------
    if (automobile.make) {
      reportProgress("filling_make", `Selecting make: ${automobile.make}`);
      await sendCommand("selectDropdown", {
        triggerSelectors: [
          'label[aria-label*="Make" i]',
          '[data-testid*="make"]',
          'div[role="combobox"][aria-label*="Make" i]',
          'select[name="make"]',
        ],
        optionText: automobile.make,
      });
      await randomDelay(minD, maxD);
    }

    // ------ Step 8: Select Model ------
    if (automobile.model) {
      reportProgress("filling_model", `Selecting model: ${automobile.model}`);
      await sendCommand("selectDropdown", {
        triggerSelectors: [
          'label[aria-label*="Model" i]',
          '[data-testid*="model"]',
          'div[role="combobox"][aria-label*="Model" i]',
          'select[name="model"]',
        ],
        optionText: automobile.model,
      });
      await randomDelay(minD, maxD);
    }

    // ------ Step 9: Fill Location ------
    if (marketplace.location) {
      reportProgress(
        "filling_location",
        `Filling location: ${marketplace.location}`
      );
      await sendCommand("fillInput", {
        selectors: [
          'input[aria-label*="Location" i]',
          'input[placeholder*="location" i]',
          'input[name="location"]',
        ],
        value: marketplace.location,
        typingDelay: { min: settings.typingDelayMin, max: settings.typingDelayMax },
      });
      await randomDelay(minD, maxD);

      // Location often shows a dropdown suggestion — click the first one
      await delay(800);
      await sendCommand("clickFirstSuggestion", {
        selectors: [
          'ul[role="listbox"] li:first-child',
          'div[role="option"]',
          '[data-testid*="location-suggestion"]',
        ],
      });
      await randomDelay(minD, maxD);
    }

    // ------ Step 10: Fill Description ------
    if (marketplace.description) {
      reportProgress("filling_description", "Filling description…");
      await sendCommand("fillTextarea", {
        selectors: [
          'textarea[aria-label*="Description" i]',
          'textarea[placeholder*="description" i]',
          'textarea[name="description"]',
          'div[contenteditable="true"][aria-label*="Description" i]',
          'div[contenteditable="true"][role="textbox"]',
        ],
        value: marketplace.description,
        typingDelay: { min: settings.typingDelayMin, max: settings.typingDelayMax },
      });
      await randomDelay(minD, maxD);
    }

    // ------ Step 11: Upload Images ------
    reportProgress(
      "uploading_images",
      `Uploading ${images.length} image(s)…`
    );

    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      reportProgress(
        "uploading_image",
        `Uploading image ${i + 1}/${images.length}: ${img.filename}`
      );

      const uploadResult = await sendCommand("uploadImage", {
        imageDataUrl: img.dataUrl,
        mimeType: img.mimeType,
        filename: img.filename,
        fileInputSelectors: [
          'input[type="file"][accept*="image"]',
          'input[type="file"][multiple]',
          'input[type="file"]',
        ],
      });

      if (!uploadResult.success) {
        reportProgress(
          "image_upload_failed",
          `⚠️ Failed to upload ${img.filename}: ${uploadResult.error}`
        );
      }

      // Wait between each image upload so Facebook processes them
      await randomDelay(1500, 4000);
    }

    reportProgress(
      "all_images_uploaded",
      `All ${images.length} image(s) uploaded`
    );
    await randomDelay(minD, maxD);

    // ------ Step 12: Review / CAPTCHA check again ------
    if (detectCaptcha()) {
      chrome.runtime.sendMessage({
        action: "automationError",
        error: "CAPTCHA appeared after filling. Solve it and submit manually.",
      });
      return;
    }

    // ------ Step 13: Submit ------
    reportProgress("submitting", "Looking for Publish/Next button…");
    await sendCommand("clickButton", {
      selectors: [
        'div[role="button"][aria-label*="Publish" i]',
        'div[role="button"][aria-label*="Post" i]',
        'button[type="submit"]',
        'div[role="button"]:has(span):not([aria-disabled="true"])',
      ],
      buttonTextPatterns: ["Publish", "Post Listing", "Next", "Submit"],
    });

    reportProgress("submitted", "Listing submitted! Verifying…");
    await delay(5000); // Wait for Facebook to process

    // Check if we're still on the create page (error) or redirected (success)
    if (window.location.href.includes("/marketplace/create/")) {
      // Might need to click through additional steps
      // Check for "Next" or additional confirmation
      const nextBtn = await waitForAnyElement(
        [
          'div[role="button"][aria-label*="Next" i]',
          'div[role="button"][aria-label*="Publish" i]',
          'div[role="button"][aria-label*="Post" i]',
        ],
        5000
      );
      if (nextBtn) {
        nextBtn.element.click();
        await delay(5000);
      }
    }

    // ------ Step 14: Done ------
    reportProgress("done", "✅ Listing automation complete!");
    chrome.runtime.sendMessage({
      action: "automationComplete",
      result: { automobileId: automobile.id, url: window.location.href },
    });
  } catch (err) {
    reportProgress("error", `❌ Error: ${err.message}`);
    chrome.runtime.sendMessage({
      action: "automationError",
      error: err.message,
    });
  }
}

/* ================================================================
   MESSAGE LISTENER — receive commands from background.js
   ================================================================ */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "fillForm") {
    if (isRunning) {
      sendResponse({ success: false, error: "Automation already running" });
      return;
    }
    isRunning = true;
    runAutomation(message.data)
      .then(() => {
        isRunning = false;
      })
      .catch((err) => {
        isRunning = false;
        console.error("[AutoLister]", err);
      });
    sendResponse({ success: true });
    return;
  }

  if (message.action === "ping") {
    sendResponse({ alive: true, isRunning });
    return;
  }

  if (message.action === "stopAutomation") {
    isRunning = false;
    sendResponse({ ok: true });
    return;
  }
});

/* ---------- also listen for MAIN-world ready signal ---------- */
window.addEventListener("fb-auto-ready", () => {
  mainWorldReady = true;
  console.log("[AutoLister] MAIN world script is ready");
});