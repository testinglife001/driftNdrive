// lib/dom-helpers.js

/**
 * Facebook uses React and dynamically generated class names.
 * We use aria labels, roles, placeholders, and structural selectors
 * instead of class names for stability.
 */

const FBSelectors = {
  // Create listing page selectors (Facebook changes these; update as needed)
  // These use a combination of accessibility attributes and structural patterns

  // Title / Listing name
  titleInput:
    'label[aria-label="Listing title"] input, ' +
    'label[aria-label="Title"] input, ' +
    'input[aria-label="Listing title"], ' +
    'input[placeholder*="title" i], ' +
    'input[placeholder*="What are you selling" i]',

  // Price
  priceInput:
    'label[aria-label="Price"] input, ' +
    'input[aria-label="Price"], ' +
    'input[placeholder*="Price" i], ' +
    'input[placeholder*="0"]',

  // Category dropdown / selection
  categoryButton:
    'label[aria-label="Category"] [role="combobox"], ' +
    'label[aria-label="Category"] div[role="button"], ' +
    'div[aria-label="Category"][role="combobox"], ' +
    '[data-testid="category-select"]',

  // Location
  locationInput:
    'label[aria-label="Location"] input, ' +
    'input[aria-label="Location"], ' +
    'input[placeholder*="location" i], ' +
    'input[placeholder*="city" i]',

  // Description
  descriptionTextarea:
    'label[aria-label="Description"] textarea, ' +
    'textarea[aria-label="Description"], ' +
    'textarea[placeholder*="description" i], ' +
    'textarea[placeholder*="Tell us" i]',

  // Tags
  tagsInput:
    'label[aria-label="Tags"] input, ' +
    'input[aria-label="Tags"], ' +
    'input[placeholder*="tag" i]',

  // Photo upload area
  photoInput:
    'input[type="file"][accept*="image"], ' +
    'input[type="file"][accept*="photo"]',

  // Next / Publish buttons
  nextButton:
    'div[aria-label="Next"][role="button"], ' +
    'div[aria-label="Next"] > div[role="button"], ' +
    'span[text-content="Next"]',

  publishButton:
    'div[aria-label="Publish"][role="button"], ' +
    'div[aria-label="Publish"] > div[role="button"]',
};

/**
 * Wait for an element matching the selector to appear in the DOM.
 * Facebook is SPA — elements load dynamically.
 */
function waitForElement(selector, timeoutMs = 15000, root = document) {
  return new Promise((resolve, reject) => {
    const el = root.querySelector(selector);
    if (el) return resolve(el);

    const observer = new MutationObserver((mutations, obs) => {
      const el = root.querySelector(selector);
      if (el) {
        obs.disconnect();
        resolve(el);
      }
    });

    observer.observe(root.body || root, {
      childList: true,
      subtree: true,
    });

    setTimeout(() => {
      observer.disconnect();
      reject(new Error(`Element not found: ${selector} (timeout)`));
    }, timeoutMs);
  });
}

/**
 * Wait for multiple elements matching a selector.
 */
function waitForElements(selector, count, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const els = document.querySelectorAll(selector);
    if (els.length >= count) return resolve(Array.from(els));

    const observer = new MutationObserver(() => {
      const els = document.querySelectorAll(selector);
      if (els.length >= count) {
        observer.disconnect();
        resolve(Array.from(els));
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    setTimeout(() => {
      observer.disconnect();
      reject(
        new Error(
          `Found ${document.querySelectorAll(selector).length}/${count} elements for: ${selector}`
        )
      );
    }, timeoutMs);
  });
}

/**
 * Simulate realistic human-like input into React-controlled fields.
 * React overrides native input events; we must dispatch events that
 * React's event system listens to.
 */
async function simulateType(element, text, options = {}) {
  const delay = options.delay || 50; // ms between keystrokes
  const clearFirst = options.clearFirst !== false;

  element.focus();
  element.click();

  // Select all existing text and delete
  if (clearFirst && element.value) {
    document.execCommand("selectAll", false, null);
    document.execCommand("delete", false, null);
    await sleep(100);
  }

  // Type character by character for realism
  for (const char of text) {
    // React requires native input events
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value"
    )?.set || Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      "value"
    )?.set;

    if (nativeInputValueSetter) {
      nativeInputValueSetter.call(element, element.value + char);
    } else {
      element.value += char;
    }

    // Dispatch events React listens to
    element.dispatchEvent(
      new Event("input", { bubbles: true, cancelable: true })
    );
    element.dispatchEvent(
      new Event("change", { bubbles: true, cancelable: true })
    );

    // Also dispatch keyboard events for completeness
    element.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: char,
        bubbles: true,
        cancelable: true,
      })
    );
    element.dispatchEvent(
      new KeyboardEvent("keyup", {
        key: char,
        bubbles: true,
        cancelable: true,
      })
    );

    await sleep(delay + Math.random() * 50);
  }
}

/**
 * Simulate clicking a React button/div.
 */
async function simulateClick(element) {
  const events = ["pointerdown", "mousedown", "pointerup", "mouseup", "click"];
  for (const eventType of events) {
    element.dispatchEvent(
      new MouseEvent(eventType, {
        bubbles: true,
        cancelable: true,
        view: window,
      })
    );
    await sleep(50);
  }
}

/**
 * Select an option from a Facebook custom dropdown.
 * These are NOT native <select> elements — they are React components.
 */
async function selectDropdownOption(
  triggerSelector,
  optionText,
  timeoutMs = 10000
) {
  // Click to open the dropdown
  const trigger = await waitForElement(triggerSelector, timeoutMs);
  await simulateClick(trigger);
  await sleep(800);

  // Find the option in the dropdown menu (Facebook renders these as list items)
  const optionSelectors = [
    `[role="option"]`,
    `[role="listbox"] [role="option"]`,
    `[role="menuitem"]`,
    `[role="listbox"] li`,
  ];

  for (const sel of optionSelectors) {
    const options = document.querySelectorAll(sel);
    for (const opt of options) {
      if (opt.textContent.trim().toLowerCase() === optionText.toLowerCase()) {
        await simulateClick(opt);
        await sleep(500);
        return true;
      }
    }
  }

  throw new Error(
    `Option "${optionText}" not found in dropdown for ${triggerSelector}`
  );
}

/**
 * Select Facebook's vehicle category by navigating:
 * Category > Vehicles > [specific type]
 */
async function selectVehicleCategory(categoryName) {
  // Facebook Marketplace categories are nested:
  // Main Category → Subcategory
  // For vehicles: "Vehicles" → "Cars & Trucks" / "SUVs" / etc.

  const categoryMap = {
    Sedans: ["Vehicles", "Cars & Trucks"],
    Coupes: ["Vehicles", "Cars & Trucks"],
    SUVs: ["Vehicles", "SUVs"],
    Trucks: ["Vehicles", "Trucks"],
    Vans: ["Vehicles", "Vans"],
    Convertibles: ["Vehicles", "Cars & Trucks"],
    Hatchbacks: ["Vehicles", "Cars & Trucks"],
    Wagons: ["Vehicles", "Cars & Trucks"],
    Motorcycles: ["Vehicles", "Motorcycles"],
  };

  const path = categoryMap[categoryName] || ["Vehicles", "Cars & Trucks"];

  // Step 1: Click category selector to open it
  const categoryTrigger = await waitForElement(
    FBSelectors.categoryButton,
    10000
  );
  await simulateClick(categoryTrigger);
  await sleep(1000);

  // Step 2: Select main category "Vehicles"
  await selectOptionByText(path[0]);
  await sleep(800);

  // Step 3: Select subcategory
  if (path[1]) {
    await selectOptionByText(path[1]);
    await sleep(800);
  }
}

async function selectOptionByText(text) {
  const optionContainers = document.querySelectorAll(
    '[role="listbox"] [role="option"], [role="option"], [role="menuitem"]'
  );

  for (const option of optionContainers) {
    if (
      option.textContent.trim().toLowerCase().includes(text.toLowerCase())
    ) {
      await simulateClick(option);
      return;
    }
  }

  throw new Error(`Category option "${text}" not found`);
}

/**
 * Set location in Facebook's location field.
 * Facebook shows suggestions; we need to pick one.
 */
async function setLocation(locationData) {
  if (!locationData) return;

  const locationInput = await waitForElement(
    FBSelectors.locationInput,
    10000
  );

  const locationText = locationData.city
    ? `${locationData.city}, ${locationData.state}`
    : "";

  await simulateType(locationInput, locationText, { delay: 80 });
  await sleep(1500); // Wait for Facebook's suggestions to load

  // Click the first suggestion
  const suggestions = document.querySelectorAll(
    '[role="listbox"] [role="option"], [role="listbox"] li, ul[role="listbox"] > li'
  );

  if (suggestions.length > 0) {
    await simulateClick(suggestions[0]);
    await sleep(500);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Expose globally
window.FBSelectors = FBSelectors;
window.waitForElement = waitForElement;
window.waitForElements = waitForElements;
window.simulateType = simulateType;
window.simulateClick = simulateClick;
window.selectDropdownOption = selectDropdownOption;
window.selectVehicleCategory = selectVehicleCategory;
window.setLocation = setLocation;
window.sleep = sleep;