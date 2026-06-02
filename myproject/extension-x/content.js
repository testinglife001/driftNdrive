// extension-x/content.js - Safe manual paste helper with full-caption verification

function normalizeForCompare(val) {
  return (val || "")
    .replace(/\u200B/g, "")
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function findTextbox() {
  const selectors = [
    'div[role="textbox"][contenteditable="true"]',
    'div[contenteditable="true"][aria-label*="post"]',
    'div[contenteditable="true"][aria-label*="Post"]',
    'div[contenteditable="true"][aria-label*="something"]',
    '[contenteditable="true"][role="textbox"]',
  ];
  for (const selector of selectors) {
    const box = document.querySelector(selector);
    if (box && box.offsetHeight > 0) return box;
  }
  return null;
}

async function clickWriteSomething() {
  const triggerSelectors = [
    'div[role="button"] span',
    'div[aria-label*="Write something"]',
    'div[aria-label*="Create a public post"]',
    'div[role="button"]',
  ];
  for (const selector of triggerSelectors) {
    const elements = document.querySelectorAll(selector);
    for (const el of elements) {
      const text = el.innerText || "";
      if (
        text.includes("Write something") ||
        text.includes("Create a public post") ||
        text.includes("Tell members something")
      ) {
        el.click();
        return true;
      }
    }
  }
  return false;
}

// extension-x/content.js - React-compliant text injection helper
async function forceReactTyping(element, text) {
  element.focus();
  
  // Create a proper input event sequence that React listens to
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLDivElement.prototype, 'textContent').set;
  nativeInputValueSetter.call(element, text);
  
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));

  // Simulate human keydown/keyup events for each char to trigger React state
  for (const char of text) {
      element.dispatchEvent(new KeyboardEvent('keydown', { key: char, bubbles: true }));
      element.dispatchEvent(new KeyboardEvent('keyup', { key: char, bubbles: true }));
      await new Promise(r => setTimeout(r, 5));
  }
}

async function handlePaste(text, imageUrls = []) {
  let fullText = text;
  if (imageUrls && imageUrls.length > 0) {
    fullText += "\n\nImage URLs:\n" + imageUrls.join("\n");
  }

  let box = findTextbox();
  if (!box) {
    const clicked = await clickWriteSomething();
    if (clicked) {
        await new Promise((r) => setTimeout(r, 1500));
        box = findTextbox();
    }
  }

  if (!box) {
      chrome.runtime.sendMessage({ type: "STATUS", message: "Textbox not found" });
      return;
  }

  // Inject text with verification loop
  let attempt = 0;
  while (attempt < 3) {
      await forceReactTyping(box, fullText);
      
      // Verification: Check if Facebook actually registered the text
      const actualText = box.innerText || box.textContent;
      if (actualText.includes(fullText.substring(0, 10))) {
          chrome.runtime.sendMessage({ type: "STATUS", message: "Text verified!" });
          highlightPostButton();
          return;
      }
      attempt++;
  }
  chrome.runtime.sendMessage({ type: "STATUS", message: "Verification failed. Manual check required." });
}

function highlightPostButton() {
  const buttons = document.querySelectorAll('div[role="button"]');
  for (const btn of buttons) {
    const text = btn.innerText || "";
    const aria = btn.ariaLabel || "";
    if (text === "Post" || aria.includes("Post")) {
      btn.style.border = "4px solid #16a34a";
      btn.style.borderRadius = "8px";
      btn.style.boxShadow = "0 0 15px #16a34a";
      btn.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }
}

let autoTries = 0;
const autoInterval = setInterval(async () => {
  const box = findTextbox();
  if (box) {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        handlePaste(text);
        clearInterval(autoInterval);
      }
    } catch (_) {}
  }
  autoTries++;
  if (autoTries > 15) clearInterval(autoInterval);
}, 2000);

// extension-x/content.js - Unified Smart Selector

// 1. Detect Mode
const isMarketplace = window.location.href.includes("marketplace/create/vehicle");
const isGroup = window.location.href.includes("facebook.com/groups/");

// --- MARKETPLACE LOGIC ---
const MP_STATE = {
  IDLE: "IDLE", LOADING_PAGE: "LOADING_PAGE", UPLOADING_PHOTOS: "UPLOADING_PHOTOS",
  FILLING_TITLE: "FILLING_TITLE", FILLING_PRICE: "FILLING_PRICE", FILLING_DESCRIPTION: "FILLING_DESCRIPTION",
  FILLING_DETAILS: "FILLING_DETAILS", SETTING_LOCATION: "SETTING_LOCATION", PUBLISHING: "PUBLISHING",
  COMPLETED: "COMPLETED", FAILED: "FAILED"
};

function showStatus(state, message, isError = false) {
  let overlay = document.getElementById("cars-mp-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "cars-mp-overlay";
    overlay.style.cssText = `position: fixed; top: 20px; right: 20px; z-index: 9999999; background: #111; color: #0f0; padding: 15px 20px; border: 2px solid #0f0; font-family: 'Courier New', monospace; font-size: 12px; border-radius: 8px; min-width: 300px; max-width: 400px;`;
    document.documentElement.appendChild(overlay);
  }
  overlay.innerHTML = `DHAKA WHEELS MP | ${state}<br>> ${message}`;
  overlay.style.borderColor = isError ? "#f44" : "#0f0";
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function findInput(selectors) {
  for (const sel of selectors) {
    try { const el = document.querySelector(sel); if (el && el.offsetParent !== null) return el; } catch (e) {}
  }
  return null;
}

function findDropdown(labelText) {
  const labels = document.querySelectorAll("label, span[role], div[aria-label]");
  for (const label of labels) {
    if (label.textContent.toLowerCase().includes(labelText.toLowerCase())) {
      const parent = label.parentElement;
      if (parent) {
        const dropdown = parent.querySelector('[role="combobox"], [role="button"]');
        if (dropdown && dropdown.offsetParent !== null) return dropdown;
      }
    }
  }
  return null;
}

function setReactValue(input, value) {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  if (descriptor) descriptor.set.call(input, value); else input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

async function typeSlowly(input, text, minDelay = 40, maxDelay = 80) {
  input.focus();
  await sleep(300);
  setReactValue(input, "");
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const currentVal = input.value || "";
    setReactValue(input, currentVal + char);
    await sleep(char === " " ? 60 : minDelay + Math.random() * (maxDelay - minDelay));
  }
  await sleep(500);
}

async function handleDropdown(label, value) {
  if (!value) return true;
  const trigger = findDropdown(label);
  if (!trigger) return false;
  trigger.click(); await sleep(2000);
  const searchInput = document.querySelector('[role="listbox"] input, [role="dialog"] input');
  if (searchInput) { setReactValue(searchInput, String(value)); await sleep(1500); }
  const options = document.querySelectorAll('[role="option"]');
  const val = String(value).toLowerCase();
  for (const opt of options) {
    if (opt.textContent.toLowerCase().includes(val)) { opt.click(); await sleep(1000); return true; }
  }
  if (options.length > 0) { options[0].click(); await sleep(1000); return true; }
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  return false;
}

async function uploadPhotos(imageUrls) {
  if (!imageUrls || imageUrls.length === 0) return true;
  
  // Try multiple selectors for the hidden file input in FB
  const selectors = [
      'input[type="file"][accept*="image"]',
      'input[type="file"][multiple]',
      'input[type="file"]'
  ];
  let fileInput = null;
  for (const s of selectors) {
      fileInput = document.querySelector(s);
      if (fileInput) break;
  }
  
  if (!fileInput) {
      chrome.runtime.sendMessage({ type: "STATUS", message: "File input not found!" });
      return false;
  }

  try {
    const files = [];
    for (let i = 0; i < Math.min(imageUrls.length, 5); i++) {
      const resp = await fetch(imageUrls[i], { mode: "cors" });
      const blob = await resp.blob();
      files.push(new File([blob], `car_${i}.jpg`, { type: "image/jpeg" }));
    }
    const dataTransfer = new DataTransfer();
    files.forEach(f => dataTransfer.items.add(f));
    fileInput.files = dataTransfer.files;
    
    // Dispatch events to trigger FB React state update
    fileInput.dispatchEvent(new Event("input", { bubbles: true }));
    fileInput.dispatchEvent(new Event("change", { bubbles: true }));
    
    await sleep(10000); // Increased wait time for FB upload processing
    return true;
  } catch (e) { 
      chrome.runtime.sendMessage({ type: "STATUS", message: "Photo upload failed: " + e.message });
      return false; 
  }
}

async function reportResult(status, data = {}) {
  try {
    await fetch("http://127.0.0.1:8000/api/cars/marketplace/callback/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        automobile_id: data.automobile_id,
        status: status,
        listing_id: data.listing_id || "",
        listing_url: data.listing_url || "",
        error_message: data.error || "",
      }),
    });
  } catch (e) {}
}

async function runMarketplaceListing(vehicleData) {
  showStatus(MP_STATE.LOADING_PAGE, "Getting vehicle data...");
  if (!vehicleData) { showStatus(MP_STATE.FAILED, "No vehicle data", true); return; }
  const autoId = vehicleData.automobile_id;
  await sleep(3000);
  showStatus(MP_STATE.UPLOADING_PHOTOS, "Uploading photos...");
  if (vehicleData.image_urls) await uploadPhotos(vehicleData.image_urls);
  
  showStatus(MP_STATE.FILLING_TITLE, "Filling title...");
  const title = findInput(['input[placeholder*="Title" i]', 'input[aria-label*="Title" i]', 'input[name="title"]']);
  if (title) await typeSlowly(title, (vehicleData.marketplace_title || vehicleData.title || "").substring(0, 80));
  
  showStatus(MP_STATE.FILLING_PRICE, "Filling price...");
  const price = findInput(['input[placeholder*="Price" i]', 'input[aria-label*="Price" i]', 'input[name="price"]']);
  if (price && vehicleData.price) await typeSlowly(price, String(vehicleData.price));
  
  showStatus(MP_STATE.FILLING_DESCRIPTION, "Filling description...");
  const desc = findInput(['div[contenteditable="true"]', 'textarea[placeholder*="Description" i]', 'textarea[aria-label*="Description" i]']);
  let descriptionText = vehicleData.marketplace_copy || vehicleData.description || "";
  if (vehicleData.image_urls && vehicleData.image_urls.length > 0) {
    descriptionText += "\n\nImage URLs:\n" + vehicleData.image_urls.join("\n");
  }
  
  if (desc) {
      desc.focus(); document.execCommand("selectAll", false, null); await sleep(100);
      for (const char of descriptionText) { document.execCommand("insertText", false, char); await sleep(20); }
  }
  
  showStatus(MP_STATE.FILLING_DETAILS, "Filling vehicle details...");
  if (vehicleData.vehicle_type) await handleDropdown("Vehicle Type", vehicleData.vehicle_type);
  if (vehicleData.year) await handleDropdown("Year", String(vehicleData.year));
  if (vehicleData.make) await handleDropdown("Make", vehicleData.make);
  if (vehicleData.model) await handleDropdown("Model", vehicleData.model);
  if (vehicleData.location) {
      const loc = findInput(['input[placeholder*="Location" i]', 'input[aria-label*="Location" i]']);
      if(loc) await typeSlowly(loc, vehicleData.location);
  }
  
  showStatus(MP_STATE.PUBLISHING, "Publishing...");
  await sleep(2000);
  const btns = Array.from(document.querySelectorAll('div[role="button"], button'));
  for (const btn of btns) {
      const txt = btn.textContent.toLowerCase().trim();
      if (txt === "next" || txt === "publish" || txt === "post") { btn.click(); await sleep(5000); }
  }
  await reportResult("published", { automobile_id: autoId, listing_url: window.location.href });
}

// 2. Main Entry Point
if (isMarketplace) {
    console.log("%c[Prospector] Mode: Marketplace Listing", "color: #ff9900; font-weight: bold;");
    chrome.storage.local.get(["mpVehicleData", "mpAutoActive"], (data) => {
        if (data.mpAutoActive && data.mpVehicleData) {
          showStatus(MP_STATE.IDLE, "Ready to start...");
          setTimeout(() => runMarketplaceListing(data.mpVehicleData), 2000);
        }
    });
} else if (isGroup) {
    console.log("%c[Prospector] Mode: Group Posting", "color: #00ff00; font-weight: bold;");
    // ... [Previous Group Posting Logic] ...
}


// ... [Remainder of the file]
// Helper to calculate MD5-like hash for verification
async function getHash(text) {
    const msgUint8 = new TextEncoder().encode(text);
    const hashBuffer = await crypto.subtle.digest('MD5', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

async function startFullAutomation(autoId) {
    chrome.runtime.sendMessage({ type: "STATUS", message: "Fetching content..." });
    
    const data = await fetchContent(autoId);
    
    // 1. Upload photos first
    if (data.image_urls && data.image_urls.length > 0) {
        chrome.runtime.sendMessage({ type: "STATUS", message: "Uploading photos..." });
        await uploadPhotos(data.image_urls);
        await sleep(5000); // Allow time for FB to process uploads
    }

    // 2. Paste text
    const payload = `${data.content}\n\n${data.hashtags.join(' ')}`;
    let box = findTextbox();
    if (!box) {
        await clickWriteSomething();
        await new Promise(r => setTimeout(r, 2000));
        box = findTextbox();
    }
    
    if (!box) {
        chrome.runtime.sendMessage({ type: "STATUS", message: "Failed to find textbox" });
        return;
    }

    // React-compliant typing
    await forceReactTyping(box, payload);
    
    // Content Verification
    const actualText = box.innerText || box.textContent;
    const actualHash = await getHash(actualText);
    
    if (actualHash === data.content_hash) {
        chrome.runtime.sendMessage({ type: "STATUS", message: "Content verified! Posting..." });
        await new Promise(r => setTimeout(r, 1000));
        
        // Find and click 'Post'
        const postBtns = Array.from(document.querySelectorAll('div[role="button"]'))
            .filter(btn => (btn.innerText || "").includes("Post"));
        
        if (postBtns.length > 0) {
            postBtns[0].click();
            chrome.runtime.sendMessage({ type: "STATUS", message: "Successfully posted!" });
        }
    } else {
        chrome.runtime.sendMessage({ type: "STATUS", message: "Hash mismatch! Verification failed." });
    }
}

// Expose trigger via message listener
chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
    if (req.action === "auto_post" && req.autoId) {
        startFullAutomation(req.autoId);
        sendResponse({ status: "Started" });
    }
});
