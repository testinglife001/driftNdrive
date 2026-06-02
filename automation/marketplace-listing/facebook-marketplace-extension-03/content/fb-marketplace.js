// content/fb-marketplace.js

(() => {
  "use strict";

  // Prevent double injection
  if (window.__autoFBInitialized) return;
  window.__autoFBInitialized = true;

  const STATE_KEY = "pendingListing";
  const STATUS_KEY = "listingStatus";

  // UI overlay to show progress
  let overlay = null;

  // ─── Initialization ───────────────────────────────────────────────

  async function init() {
    // Check if there's a pending listing to create
    const result = await chrome.storage.local.get([
      STATE_KEY,
      "listingInProgress",
    ]);

    if (result.listingInProgress && result[STATE_KEY]) {
      // We have a listing to create!
      showStatusOverlay("Preparing to create listing...");
      await sleep(3000); // Let Facebook's page fully load

      try {
        await automateListingCreation(result[STATE_KEY]);
      } catch (error) {
        showStatusOverlay(`❌ Error: ${error.message}`, true);
        console.error("Listing automation error:", error);
      }
    }
  }

  // ─── Main Automation Flow ─────────────────────────────────────────

  async function automateListingCreation(autoData) {
    updateOverlay("Step 1/7: Waiting for form to load...");

    // Wait for the main form area to appear
    await waitForElement('form, [role="form"], input', 20000);
    await sleep(2000);

    // Step 1: Navigate to vehicle listing type if needed
    updateOverlay("Step 2/7: Selecting vehicle category...");
    await selectListingType();

    // Step 2: Upload images
    updateOverlay("Step 3/7: Uploading images...");
    await uploadImages(autoData.image_urls || []);

    // Step 3: Fill title
    updateOverlay("Step 4/7: Filling title...");
    await fillTitle(autoData.fb_title);

    // Step 4: Fill price
    updateOverlay("Step 5/7: Setting price...");
    await fillPrice(autoData.price);

    // Step 5: Select category
    updateOverlay("Step 6/7: Selecting category...");
    await selectCategory(autoData.fb_category);

    // Step 6: Fill description
    updateOverlay("Step 7/7: Filling description and details...");
    await fillDescription(autoData.fb_description);

    // Step 7: Set location
    await setLocation(autoData.fb_location);

    // Fill additional vehicle-specific fields
    await fillVehicleDetails(autoData);

    // Add tags if the field exists
    await fillTags(autoData.fb_tags);

    // Done — inform the user
    updateOverlay("✅ Form filled! Review and click Publish when ready.", false);

    // Record the action for rate limiting
    chrome.runtime.sendMessage({ type: "RECORD_ACTION" });

    // Clear the pending state
    chrome.storage.local.remove([STATE_KEY, "listingInProgress"]);
  }

  // ─── Step-by-Step Implementations ─────────────────────────────────

  async function selectListingType() {
    // Facebook Marketplace first asks "What type of listing is this?"
    // We need to click "Item for Sale" or similar
    try {
      const itemForSale = await waitForElement(
        '[aria-label="Item for sale"], ' +
          'div[role="button"]:has(span:contains("Item for sale")), ' +
          '[data-testid="item-for-sale"]',
        5000
      );
      await simulateClick(itemForSale);
      await sleep(1500);
    } catch {
      // May already be on the correct form, or Facebook updated their flow
      console.log("Could not find 'Item for sale' selector — continuing");
    }
  }

  async function uploadImages(imageUrls) {
    if (!imageUrls || imageUrls.length === 0) return;

    // Find the file input for photos
    const fileInput = await waitForElement(
      FBSelectors.photoInput,
      10000
    );

    // Fetch each image via the background proxy and convert to File objects
    const files = [];

    for (let i = 0; i < Math.min(imageUrls.length, 10); i++) {
      // Facebook allows max ~10 images
      updateOverlay(`Downloading image ${i + 1}/${imageUrls.length}...`);

      try {
        // Request the background script to proxy the image
        const base64Data = await new Promise((resolve, reject) => {
          chrome.runtime.sendMessage(
            { type: "PROXY_IMAGE", imageUrl: imageUrls[i] },
            (response) => {
              if (response?.error) reject(new Error(response.error));
              else resolve(response);
            }
          );
        });

        if (base64Data) {
          const file = dataURLtoFile(
            base64Data,
            `auto_image_${i}.jpg`,
            "image/jpeg"
          );
          files.push(file);
        }

        // Small delay between image fetches
        await sleep(500);
      } catch (err) {
        console.error(`Failed to fetch image ${imageUrls[i]}:`, err);
      }
    }

    if (files.length === 0) {
      console.warn("No images could be downloaded");
      return;
    }

    // Create a DataTransfer object to set files on the input
    const dataTransfer = new DataTransfer();
    files.forEach((file) => dataTransfer.items.add(file));

    // Set files on the input
    fileInput.files = dataTransfer.files;

    // Dispatch change event so React picks it up
    fileInput.dispatchEvent(
      new Event("change", { bubbles: true, cancelable: true })
    );

    // Wait for images to upload and process
    updateOverlay("Waiting for images to process...");
    await sleep(3000 * files.length); // Rough estimate: 3s per image
  }

  async function fillTitle(title) {
    if (!title) return;
    const input = await waitForElement(FBSelectors.titleInput, 10000);
    await simulateType(input, title, { delay: 40 });
    await sleep(500);
  }

  async function fillPrice(price) {
    if (!price) return;
    const input = await waitForElement(FBSelectors.priceInput, 10000);

    // Facebook price field often only accepts numbers
    const priceStr = String(Math.round(price));
    await simulateType(input, priceStr, { delay: 60 });
    await sleep(500);
  }

  async function selectCategory(category) {
    if (!category) return;
    try {
      await selectVehicleCategory(category);
    } catch (err) {
      console.warn("Category selection failed:", err);
      // Continue without category — user can select manually
    }
  }

  async function fillDescription(description) {
    if (!description) return;
    const textarea = await waitForElement(
      FBSelectors.descriptionTextarea,
      10000
    );
    await simulateType(textarea, description, { delay: 25 });
    await sleep(500);
  }

  async function fillVehicleDetails(autoData) {
    // After selecting "Vehicles" category, Facebook shows additional fields
    // These appear dynamically after category selection

    await sleep(2000); // Wait for dynamic fields to render

    const vehicleFields = [
      {
        label: "Year",
        value: autoData.year?.toString(),
        selector:
          'label[aria-label="Year"] input, input[aria-label="Year"]',
      },
      {
        label: "Make",
        value: autoData.make,
        selector:
          'label[aria-label="Make"] input, input[aria-label="Make"]',
      },
      {
        label: "Model",
        value: autoData.model,
        selector:
          'label[aria-label="Model"] input, input[aria-label="Model"]',
      },
      {
        label: "Mileage",
        value: autoData.mileage?.toString(),
        selector:
          'label[aria-label="Mileage"] input, input[aria-label="Mileage"], input[placeholder*="mileage" i]',
      },
      {
        label: "Exterior Color",
        value: autoData.exterior_color,
        selector:
          'label[aria-label="Exterior color"] input, input[aria-label="Exterior color"]',
      },
      {
        label: "Interior Color",
        value: autoData.interior_color,
        selector:
          'label[aria-label="Interior color"] input, input[aria-label="Interior color"]',
      },
      {
        label: "Transmission",
        value: autoData.transmission,
        selector:
          'label[aria-label="Transmission"] [role="combobox"], select[aria-label="Transmission"]',
        isDropdown: true,
      },
      {
        label: "Fuel Type",
        value: autoData.fuel_type,
        selector:
          'label[aria-label="Fuel type"] [role="combobox"], select[aria-label="Fuel type"]',
        isDropdown: true,
      },
      {
        label: "Body Style",
        value: autoData.body_style,
        selector:
          'label[aria-label="Body style"] [role="combobox"], select[aria-label="Body style"]',
        isDropdown: true,
      },
    ];

    for (const field of vehicleFields) {
      if (!field.value) continue;

      try {
        const el = await waitForElement(field.selector, 3000);

        if (field.isDropdown) {
          await simulateClick(el);
          await sleep(800);
          await selectOptionByText(field.value);
        } else {
          await simulateType(el, field.value, { delay: 50 });
        }
        await sleep(300);
      } catch {
        // Field might not exist on this form variant
        console.log(`Field "${field.label}" not found — skipping`);
      }
    }
  }

  async function fillTags(tags) {
    if (!tags || tags.length === 0) return;

    try {
      const input = await waitForElement(FBSelectors.tagsInput, 3000);

      for (const tag of tags) {
        await simulateType(input, tag, { delay: 40, clearFirst: false });
        // Press Enter or comma to confirm tag
        input.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Enter",
            code: "Enter",
            bubbles: true,
          })
        );
        await sleep(500);
      }
    } catch {
      console.log("Tags field not found — skipping");
    }
  }

  // ─── Utility Functions ────────────────────────────────────────────

  function dataURLtoFile(dataURL, filename, mimeType) {
    const arr = dataURL.split(",");
    const mime = arr[0].match(/:(.*?);/)[1] || mimeType;
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], filename, { type: mime });
  }

  // ─── Overlay UI ───────────────────────────────────────────────────

  function showStatusOverlay(message, isError = false) {
    if (overlay) overlay.remove();

    overlay = document.createElement("div");
    overlay.id = "auto-fb-overlay";
    overlay.innerHTML = `
      <div class="auto-fb-overlay-content">
        <div class="auto-fb-logo">🚗 Auto→FB</div>
        <div class="auto-fb-message ${isError ? "error" : ""}">${message}</div>
        <div class="auto-fb-progress"></div>
        ${isError ? '<button class="auto-fb-dismiss">Dismiss</button>' : ""}
      </div>
    `;

    document.body.appendChild(overlay);

    if (isError) {
      overlay.querySelector(".auto-fb-dismiss").addEventListener("click", () => {
        overlay.remove();
        overlay = null;
      });
    }
  }

  function updateOverlay(message, showProgress = true) {
    if (!overlay) {
      showStatusOverlay(message);
      return;
    }

    const msgEl = overlay.querySelector(".auto-fb-message");
    if (msgEl) msgEl.textContent = message;

    const progressEl = overlay.querySelector(".auto-fb-progress");
    if (progressEl) {
      progressEl.style.display = showProgress ? "block" : "none";
    }
  }

  // ─── Start ────────────────────────────────────────────────────────

  // Run when DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();