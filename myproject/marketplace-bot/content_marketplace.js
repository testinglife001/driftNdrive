// marketplace-bot/content_marketplace.js
// Facebook Marketplace Vehicle Listing Automation for cars app
// State-machine DOM automation

const MP_STATE = {
  IDLE: "IDLE",
  LOADING_PAGE: "LOADING_PAGE",
  UPLOADING_PHOTOS: "UPLOADING_PHOTOS",
  FILLING_TITLE: "FILLING_TITLE",
  FILLING_PRICE: "FILLING_PRICE",
  FILLING_DESCRIPTION: "FILLING_DESCRIPTION",
  FILLING_DETAILS: "FILLING_DETAILS",
  SETTING_LOCATION: "SETTING_LOCATION",
  PUBLISHING: "PUBLISHING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
};

// Simple status overlay
function showStatus(state, message, isError = false) {
  let overlay = document.getElementById("cars-mp-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "cars-mp-overlay";
    overlay.style.cssText = `
      position: fixed; top: 20px; right: 20px; z-index: 9999999;
      background: #111; color: #0f0; padding: 15px 20px;
      border: 2px solid #0f0; font-family: 'Courier New', monospace;
      font-size: 12px; border-radius: 8px;
      min-width: 300px; max-width: 400px;
    `;
    document.documentElement.appendChild(overlay);
  }
  overlay.innerHTML = `DHAKA WHEELS MP | ${state}<br>> ${message}`;
  overlay.style.borderColor = isError ? "#f44" : "#0f0";
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

// Find input by various strategies
function findInput(selectors) {
  for (const sel of selectors) {
    try {
      const el = document.querySelector(sel);
      if (el && el.offsetParent !== null) return el;
    } catch (e) {}
  }
  return null;
}

// Find dropdown trigger by label
function findDropdown(labelText) {
  // Find label containing text
  const labels = document.querySelectorAll("label, span[role], div[aria-label]");
  for (const label of labels) {
    if (label.textContent.toLowerCase().includes(labelText.toLowerCase())) {
      // Find adjacent/nested dropdown
      const parent = label.parentElement;
      if (parent) {
        const dropdown = parent.querySelector('[role="combobox"], [role="button"]');
        if (dropdown && dropdown.offsetParent !== null) return dropdown;
      }
    }
  }
  return null;
}

// Set React input value
function setReactValue(input, value) {
  const descriptor = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype, "value"
  );
  if (descriptor) {
    descriptor.set.call(input, value);
  } else {
    input.value = value;
  }
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

// Type with human delays
async function typeSlowly(input, text, minDelay = 40, maxDelay = 80) {
  input.focus();
  await sleep(300);
  setReactValue(input, "");
  
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const currentVal = input.value || "";
    setReactValue(input, currentVal + char);
    const delay = char === " " ? 60 : minDelay + Math.random() * (maxDelay - minDelay);
    await sleep(delay);
  }
  await sleep(500);
}

// Handle dropdown selection
async function handleDropdown(label, value) {
  if (!value) return true;
  
  const trigger = findDropdown(label);
  if (!trigger) {
    console.log(`Dropdown not found: ${label}`);
    return false;
  }

  trigger.click();
  await sleep(2000);

  // Find search input in dropdown
  const searchInput = document.querySelector('[role="listbox"] input, [role="dialog"] input');
  if (searchInput) {
    setReactValue(searchInput, String(value));
    await sleep(1500);
  }

  // Find and click option
  const options = document.querySelectorAll('[role="option"]');
  const valueLower = String(value).toLowerCase();
  
  for (const opt of options) {
    if (opt.textContent.toLowerCase().includes(valueLower)) {
      opt.click();
      await sleep(1000);
      return true;
    }
  }

  // Click first option as fallback
  if (options.length > 0) {
    options[0].click();
    await sleep(1000);
    return true;
  }

  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  return false;
}

// Upload photos
async function uploadPhotos(imageUrls) {
  if (!imageUrls || imageUrls.length === 0) return true;

  const fileInput = document.querySelector('input[type="file"][accept*="image"]');
  if (!fileInput) return false;

  try {
    const files = [];
    for (let i = 0; i < Math.min(imageUrls.length, 5); i++) {
      try {
        const resp = await fetch(imageUrls[i], { mode: "cors" });
        const blob = await resp.blob();
        files.push(new File([blob], `car_${i}.jpg`, { type: "image/jpeg" }));
      } catch (e) {
        console.log("Image fetch error:", e);
      }
    }

    if (files.length === 0) return false;

    const dataTransfer = new DataTransfer();
    files.forEach(f => dataTransfer.items.add(f));
    fileInput.files = dataTransfer.files;
    fileInput.dispatchEvent(new Event("change", { bubbles: true }));
    
    await sleep(8000);
    return true;
  } catch (e) {
    console.log("Upload error:", e);
    return false;
  }
}

// Report result to Django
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
    return true;
  } catch (e) {
    console.log("Report error:", e);
    return false;
  }
}

// Main execution
async function runMarketplaceListing(vehicleData) {
  showStatus(MP_STATE.LOADING_PAGE, "Getting vehicle data...");
  
  if (!vehicleData) {
    showStatus(MP_STATE.FAILED, "No vehicle data", true);
    return;
  }

  const autoId = vehicleData.automobile_id;

  // Wait for page to be ready
  await sleep(3000);
  
  // Upload photos first
  showStatus(MP_STATE.UPLOADING_PHOTOS, "Uploading photos...");
  if (vehicleData.image_urls && vehicleData.image_urls.length > 0) {
    await uploadPhotos(vehicleData.image_urls);
  }

  // Fill title
  showStatus(MP_STATE.FILLING_TITLE, "Filling title...");
  const titleInput = findInput([
    'input[placeholder*="Title" i]',
    'input[name="title"]',
    'input[aria-label*="title" i]',
  ]);
  
  if (titleInput) {
    await typeSlowly(titleInput, (vehicleData.marketplace_title || vehicleData.title).substring(0, 80));
  }

  // Fill price
  showStatus(MP_STATE.FILLING_PRICE, "Filling price...");
  const priceInput = findInput([
    'input[placeholder*="Price" i]',
    'input[name="price"]',
    'input[type="number"]',
  ]);
  
  if (priceInput && vehicleData.price) {
    await typeSlowly(priceInput, vehicleData.price);
  }

  // Fill description
  showStatus(MP_STATE.FILLING_DESCRIPTION, "Filling description...");
  const descInput = findInput([
    'div[contenteditable="true"]',
    'textarea[placeholder*="Description" i]',
  ]);
  
  if (descInput && vehicleData.marketplace_copy) {
    // Select all and replace
    descInput.focus();
    document.execCommand("selectAll", false, null);
    await sleep(100);
    
    for (const char of vehicleData.marketplace_copy) {
      document.execCommand("insertText", false, char);
      await sleep(30 + Math.random() * 30);
    }
    await sleep(500);
  }

  // Fill vehicle details
  showStatus(MP_STATE.FILLING_DETAILS, "Filling vehicle details...");
  
  if (vehicleData.year) {
    await handleDropdown("Year", String(vehicleData.year));
  }
  if (vehicleData.make) {
    await handleDropdown("Make", vehicleData.make);
    await sleep(2000);
  }
  if (vehicleData.model) {
    await handleDropdown("Model", vehicleData.model);
  }
  if (vehicleData.mileage) {
    const mileageInput = findInput(['input[placeholder*="Mileage" i]']);
    if (mileageInput) {
      await typeSlowly(mileageInput, String(vehicleData.mileage));
    }
  }
  if (vehicleData.fuel_type) {
    await handleDropdown("Fuel", vehicleData.fuel_type);
  }
  if (vehicleData.transmission) {
    await handleDropdown("Transmission", vehicleData.transmission);
  }

  // Set location
  showStatus(MP_STATE.SETTING_LOCATION, "Setting location...");
  const locationInput = findInput([
    'input[placeholder*="Location" i]',
    'input[aria-label*="location" i]',
  ]);
  
  if (locationInput && vehicleData.location) {
    await typeSlowly(locationInput, vehicleData.location);
    await sleep(2000);
    
    // Click first suggestion
    const suggestion = document.querySelector('[role="listbox"] [role="option"]');
    if (suggestion) {
      suggestion.click();
      await sleep(1000);
    }
  }

  // Click Next / Publish
  showStatus(MP_STATE.PUBLISHING, "Publishing...");
  await sleep(1000);
  
  // Find and click Next button first
  const nextBtn = document.querySelectorAll('div[role="button"], button');
  for (const btn of nextBtn) {
    const text = btn.textContent.toLowerCase().trim();
    if (text === "next") {
      btn.click();
      await sleep(5000);
      break;
    }
  }

  // Find and click Publish button
  for (const btn of nextBtn) {
    const text = btn.textContent.toLowerCase().trim();
    if (text === "publish" || text === "post") {
      btn.click();
      await sleep(8000);
      break;
    }
  }

  // Check result
  const currentUrl = window.location.href;
  if (currentUrl.includes("/marketplace/item/")) {
    const listingId = currentUrl.match(/\/marketplace\/item\/(\d+)/)?.[1] || "";
    showStatus(MP_STATE.COMPLETED, `Published! ID: ${listingId}`);
    
    await reportResult("published", {
      automobile_id: autoId,
      listing_id: listingId,
      listing_url: currentUrl,
    });
  } else {
    showStatus(MP_STATE.FAILED, "Publish verification failed", true);
    
    await reportResult("failed", {
      automobile_id: autoId,
      error: "Publish verification failed",
    });
  }
}

// Listen for start message from background
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "START_MARKETPLACE_JOB") {
    chrome.storage.local.get(["mpVehicleData"], (data) => {
      if (data.mpVehicleData) {
        runMarketplaceListing(data.mpVehicleData);
      }
    });
  }
});

// Auto-check on marketplace page
if (window.location.href.includes("marketplace/create/vehicle")) {
  chrome.storage.local.get(["mpVehicleData", "mpAutoActive"], (data) => {
    if (data.mpAutoActive && data.mpVehicleData) {
      showStatus(MP_STATE.IDLE, "Ready to start...");
      setTimeout(() => runMarketplaceListing(data.mpVehicleData), 2000);
    }
  });
}