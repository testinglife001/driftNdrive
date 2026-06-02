// ================================================================
// content/injected.js — MAIN world script
// ================================================================
// This script is injected into Facebook's MAIN JavaScript world
// so it has access to the page's real DOM APIs, React internals,
// and can create File objects that Facebook's code will accept.
//
// Communication: receives commands via CustomEvent 'fb-auto-command',
// sends responses via 'fb-auto-response'.
// ================================================================

(function () {
  "use strict";

  // Signal to content script that we're ready
  window.dispatchEvent(new CustomEvent("fb-auto-ready"));

  /* ---------- utility ---------- */
  function randomDelay(minMs, maxMs) {
    return new Promise((r) =>
      setTimeout(r, minMs + Math.random() * (maxMs - minMs))
    );
  }

  /**
   * Find the first matching element from a list of selectors.
   */
  function findFirst(selectors) {
    for (const sel of selectors) {
      try {
        const el = document.querySelector(sel);
        if (el) return el;
      } catch (e) {
        // Invalid selector — skip
      }
    }
    return null;
  }

  /**
   * Find all matching elements from selectors (first selector that yields results).
   */
  function findAll(selectors) {
    for (const sel of selectors) {
      try {
        const els = document.querySelectorAll(sel);
        if (els.length > 0) return Array.from(els);
      } catch (e) {}
    }
    return [];
  }

  /* ================================================================
     React-compatible value setter
     ================================================================
     React overrides the .value property on input/textarea elements.
     To programmatically set a value that React will recognize, we
     must call the NATIVE setter (from the HTMLElement prototype)
     and then dispatch 'input' + 'change' events with { bubbles: true }.
     ================================================================ */

  function getNativeSetter(tagName) {
    const proto =
      tagName === "TEXTAREA"
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    return Object.getOwnPropertyDescriptor(proto, "value").set;
  }

  /**
   * Set a value on an input/textarea in a way React will detect.
   */
  function setReactValue(element, value) {
    const setter = getNativeSetter(element.tagName);
    setter.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  }

  /**
   * Type a value character by character, mimicking human typing.
   * Each keystroke uses the native setter + input event.
   */
  async function typeValue(element, value, delayMin = 30, delayMax = 100) {
    element.focus();
    // Clear existing value
    setReactValue(element, "");

    for (let i = 0; i < value.length; i++) {
      const char = value[i];
      // Simulate keydown/keypress/keyup for more realism
      element.dispatchEvent(
        new KeyboardEvent("keydown", { key: char, bubbles: true })
      );
      element.dispatchEvent(
        new KeyboardEvent("keypress", { key: char, bubbles: true })
      );

      // Set the value with the new character appended
      setReactValue(element, value.substring(0, i + 1));

      element.dispatchEvent(
        new KeyboardEvent("keyup", { key: char, bubbles: true })
      );

      // Random typing delay
      await randomDelay(delayMin, delayMax);
    }

    // Final blur to trigger any validation
    element.dispatchEvent(new Event("blur", { bubbles: true }));
  }

  /* ================================================================
     COMMAND: fillInput
     Fill a text input with a value, using human-like typing.
     ================================================================ */
  async function handleFillInput(data) {
    const { selectors, value, typingDelay } = data;
    const el = findFirst(selectors);
    if (!el) {
      return { success: false, error: `Input not found: ${selectors.join(", ")}` };
    }

    const minD = typingDelay?.min || 30;
    const maxD = typingDelay?.max || 100;

    // Click/focus the element first
    el.click();
    await randomDelay(100, 300);
    el.focus();
    await randomDelay(100, 200);

    // Select all existing text and delete it
    document.execCommand("selectAll");
    document.execCommand("delete");
    await randomDelay(100, 200);

    await typeValue(el, value, minD, maxD);
    return { success: true };
  }

  /* ================================================================
     COMMAND: fillTextarea
     Fill a textarea or contenteditable div.
     ================================================================ */
  async function handleFillTextarea(data) {
    const { selectors, value, typingDelay } = data;
    const el = findFirst(selectors);
    if (!el) {
      return {
        success: false,
        error: `Textarea not found: ${selectors.join(", ")}`,
      };
    }

    const minD = typingDelay?.min || 30;
    const maxD = typingDelay?.max || 100;

    el.click();
    await randomDelay(100, 300);
    el.focus();
    await randomDelay(100, 200);

    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
      document.execCommand("selectAll");
      document.execCommand("delete");
      await randomDelay(100, 200);
      await typeValue(el, value, minD, maxD);
    } else if (el.contentEditable === "true") {
      // contenteditable div — use execCommand
      el.innerHTML = "";
      el.focus();
      // Type character by character for realism
      for (let i = 0; i < value.length; i++) {
        document.execCommand("insertText", false, value[i]);
        await randomDelay(minD, maxD);
      }
    }

    return { success: true };
  }

  /* ================================================================
     COMMAND: selectDropdown
     Click a dropdown trigger, then click the matching option.
     Handles both native <select> and custom React dropdowns.
     ================================================================ */
  async function handleSelectDropdown(data) {
    const { triggerSelectors, optionText } = data;

    // --- Strategy A: native <select> ---
    const nativeSelect = findFirst(
      triggerSelectors.map((s) => `select${s.replace(/label|div/g, "")}`).concat(triggerSelectors)
    );
    if (nativeSelect && nativeSelect.tagName === "SELECT") {
      const options = nativeSelect.options;
      for (let i = 0; i < options.length; i++) {
        if (
          options[i].textContent.trim().toLowerCase() ===
            optionText.toLowerCase() ||
          options[i].value.toLowerCase() === optionText.toLowerCase()
        ) {
          nativeSelect.selectedIndex = i;
          nativeSelect.dispatchEvent(new Event("change", { bubbles: true }));
          return { success: true };
        }
      }
    }

    // --- Strategy B: custom React dropdown ---
    // Find the trigger element (could be a label wrapping a combobox, etc.)
    let trigger = findFirst(triggerSelectors);

    // If the selector matches a label, find the associated input/comboBox
    if (trigger && trigger.tagName === "LABEL") {
      const comboBox = trigger.querySelector(
        '[role="combobox"], input, select'
      );
      if (comboBox) trigger = comboBox;
    }

    if (!trigger) {
      // Try finding by text content
      const allLabels = document.querySelectorAll("label, div[role='combobox']");
      for (const lbl of allLabels) {
        if (
          lbl.textContent.toLowerCase().includes(optionText.toLowerCase()) ||
          lbl.getAttribute("aria-label")?.toLowerCase().includes(optionText.toLowerCase())
        ) {
          // This is the label itself, not the trigger — skip
        }
      }
      return {
        success: false,
        error: `Dropdown trigger not found for: ${optionText}`,
      };
    }

    // Click to open the dropdown
    trigger.click();
    await randomDelay(500, 1200);

    // Find the option in the dropdown list
    const optionSelectors = [
      '[role="option"]',
      '[role="menuitem"]',
      '[role="listbox"] li',
      '[role="listbox"] div[role="option"]',
      "ul li",
    ];

    for (const optSel of optionSelectors) {
      const options = document.querySelectorAll(optSel);
      for (const opt of options) {
        const text = opt.textContent.trim().toLowerCase();
        if (
          text === optionText.toLowerCase() ||
          text.includes(optionText.toLowerCase())
        ) {
          opt.click();
          await randomDelay(300, 600);
          return { success: true };
        }
      }
    }

    // If we got here, the option wasn't found — try typing in the combobox
    if (trigger.getAttribute("role") === "combobox" || trigger.tagName === "INPUT") {
      trigger.focus();
      document.execCommand("selectAll");
      document.execCommand("delete");
      await randomDelay(200, 400);

      // Type the option text
      for (const char of optionText) {
        document.execCommand("insertText", false, char);
        await randomDelay(30, 80);
      }
      await randomDelay(800, 1500);

      // Click the first suggestion
      const firstOption = document.querySelector(
        '[role="option"], [role="listbox"] li'
      );
      if (firstOption) {
        firstOption.click();
        return { success: true };
      }
    }

    return {
      success: false,
      error: `Option "${optionText}" not found in dropdown`,
    };
  }

  /* ================================================================
     COMMAND: uploadImage
     Create a File from a base64 data-URI and inject it into
     Facebook's file input using the DataTransfer API.
     ================================================================ */
  async function handleUploadImage(data) {
    const { imageDataUrl, mimeType, filename, fileInputSelectors } = data;

    // 1. Convert base64 data-URI → Blob → File
    const file = dataUrlToFile(imageDataUrl, filename, mimeType);
    if (!file) {
      return { success: false, error: "Failed to create File from data-URI" };
    }

    // 2. Find the file input element
    let fileInput = findFirst(fileInputSelectors);

    if (!fileInput) {
      // Try to find it by looking near the photo upload area
      const photoArea = document.querySelector(
        '[data-testid*="photo"], [aria-label*="photo" i], [aria-label*="Photo" i], [aria-label*="Add photo" i]'
      );
      if (photoArea) {
        // Search within the photo area's parent
        const container = photoArea.closest("div")?.parentElement || photoArea.parentElement;
        if (container) {
          fileInput = container.querySelector('input[type="file"]');
        }
      }
    }

    if (!fileInput) {
      // Last resort: find ANY file input on the page
      fileInput = document.querySelector('input[type="file"]');
    }

    if (!fileInput) {
      return {
        success: false,
        error: "No file input found on the page for image upload",
      };
    }

    // 3. Inject the file using DataTransfer API
    try {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      fileInput.files = dataTransfer.files;

      // Dispatch change event so Facebook's handler picks it up
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
      // Some implementations also listen for 'input'
      fileInput.dispatchEvent(new Event("input", { bubbles: true }));

      return { success: true, filename };
    } catch (err) {
      // Fallback: try drag-and-drop simulation on the upload area
      return await tryDragAndDropUpload(file, fileInputSelectors);
    }
  }

  /**
   * Fallback: simulate a drag-and-drop event on the upload drop zone.
   */
  async function tryDragAndDropUpload(file, dropZoneSelectors) {
    const dropZoneSelectors_list = [
      '[data-testid*="photo"]',
      '[aria-label*="Add photo" i]',
      '[aria-label*="photo" i]',
      ".x1lliihq", // Common Facebook photo upload area class
    ];

    let dropZone = findFirst(dropZoneSelectors_list);
    if (!dropZone) {
      // Try to find the drop zone near the file input
      const fileInput = findFirst(['input[type="file"]']);
      if (fileInput) {
        dropZone = fileInput.closest("div")?.parentElement;
      }
    }

    if (!dropZone) {
      return {
        success: false,
        error: "No drop zone found for drag-and-drop upload",
      };
    }

    try {
      const dt = new DataTransfer();
      dt.items.add(file);

      const dragEvents = ["dragenter", "dragover", "drop"];
      for (const eventName of dragEvents) {
        const evt = new DragEvent(eventName, {
          bubbles: true,
          cancelable: true,
          dataTransfer: dt,
        });
        dropZone.dispatchEvent(evt);
        await randomDelay(100, 300);
      }

      return { success: true, filename: file.name, method: "drag-drop" };
    } catch (err) {
      return {
        success: false,
        error: `Drag-and-drop upload failed: ${err.message}`,
      };
    }
  }

  /**
   * Convert a data-URI string to a File object.
   */
  function dataUrlToFile(dataUrl, filename, mimeType) {
    try {
      // Split the data-URI into its parts
      const arr = dataUrl.split(",");
      const mime = mimeType || arr[0].match(/:(.*?);/)?.[1] || "image/jpeg";
      const bstr = atob(arr[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      return new File([u8arr], filename, { type: mime });
    } catch (e) {
      console.error("[AutoLister] dataUrlToFile error:", e);
      return null;
    }
  }

  /* ================================================================
     COMMAND: clickButton
     Find and click a button, matching by selector or inner text.
     ================================================================ */
  async function handleClickButton(data) {
    const { selectors, buttonTextPatterns } = data;

    // Try selectors first
    const btn = findFirst(selectors);
    if (btn) {
      btn.click();
      return { success: true };
    }

    // Fallback: search by button text
    if (buttonTextPatterns) {
      const allButtons = document.querySelectorAll(
        'div[role="button"], button, a[role="button"]'
      );
      for (const b of allButtons) {
        const text = b.textContent.trim();
        for (const pattern of buttonTextPatterns) {
          if (
            text.toLowerCase().includes(pattern.toLowerCase()) &&
            !b.getAttribute("aria-disabled") === "true"
          ) {
            b.click();
            return { success: true, matchedText: text };
          }
        }
      }
    }

    return { success: false, error: "Button not found" };
  }

  /* ================================================================
     COMMAND: clickFirstSuggestion
     Click the first item in a suggestion dropdown (e.g., location).
     ================================================================ */
  async function handleClickFirstSuggestion(data) {
    const { selectors } = data;
    const el = findFirst(selectors);
    if (el) {
      el.click();
      return { success: true };
    }
    return { success: false, error: "No suggestion found" };
  }

  /* ================================================================
     COMMAND DISPATCHER
     Listens for 'fb-auto-command' events and dispatches to handlers.
     Responds via 'fb-auto-response' events.
     ================================================================ */
  window.addEventListener("fb-auto-command", async (e) => {
    const { id, command, ...data } = e.detail;

    let result;
    try {
      switch (command) {
        case "fillInput":
          result = await handleFillInput(data);
          break;
        case "fillTextarea":
          result = await handleFillTextarea(data);
          break;
        case "selectDropdown":
          result = await handleSelectDropdown(data);
          break;
        case "uploadImage":
          result = await handleUploadImage(data);
          break;
        case "clickButton":
          result = await handleClickButton(data);
          break;
        case "clickFirstSuggestion":
          result = await handleClickFirstSuggestion(data);
          break;
        default:
          result = { success: false, error: `Unknown command: ${command}` };
      }
    } catch (err) {
      result = { success: false, error: err.message };
    }

    // Send response back to content script
    window.dispatchEvent(
      new CustomEvent("fb-auto-response", {
        detail: { id, ...result },
      })
    );
  });

  console.log("[AutoLister] MAIN world script loaded and ready");
})();