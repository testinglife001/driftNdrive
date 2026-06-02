/**
 * utils.js — Shared helper functions for the Auto Poster extension.
 *
 * Provides:
 *   - Promise-based delays with optional randomization
 *   - Robust DOM element detection with polling
 *   - Structured error logging (sent to background → chrome.storage)
 *   - Clipboard fallback for manual posting
 *   - Base64 ↔ File conversion utilities
 *   - Text sanitization for social media posts
 *
 * This file is loaded by both the content script and (via import) the popup.
 * It does NOT depend on any DOM APIs that are unavailable in service workers.
 */

const Utils = (() => {
  "use strict";

  /* ------------------------------------------------------------------ */
  /*  DELAY / RATE-LIMIT HELPERS                                        */
  /* ------------------------------------------------------------------ */

  /**
   * Simple Promise-based delay.
   * @param {number} ms - Milliseconds to wait.
   * @returns {Promise<void>}
   */
  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Random delay within a range — makes automation feel more human.
   * @param {number} minMs - Minimum milliseconds.
   * @param {number} maxMs - Maximum milliseconds.
   * @returns {Promise<void>}
   */
  function randomDelay(minMs, maxMs) {
    const ms = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
    return delay(ms);
  }

  /* ------------------------------------------------------------------ */
  /*  DOM ELEMENT DETECTION (content-script only)                        */
  /* ------------------------------------------------------------------ */

  /**
   * Wait until a DOM element matching `selector` appears.
   * Polls every `intervalMs` until `timeoutMs` is reached.
   *
   * @param {string}      selector    - CSS selector.
   * @param {number}      [timeoutMs=15000] - Maximum wait time.
   * @param {number}      [intervalMs=500]  - Polling interval.
   * @param {Element|null}[parent=document] - Search root.
   * @returns {Promise<Element>}
   */
  function waitForElement(selector, timeoutMs = 15000, intervalMs = 500, parent = null) {
    const root = parent || document;
    return new Promise((resolve, reject) => {
      const existing = root.querySelector(selector);
      if (existing) return resolve(existing);

      const startTime = Date.now();
      const timer = setInterval(() => {
        const el = root.querySelector(selector);
        if (el) {
          clearInterval(timer);
          resolve(el);
        } else if (Date.now() - startTime > timeoutMs) {
          clearInterval(timer);
          reject(new Error(`waitForElement timed out (${timeoutMs}ms): ${selector}`));
        }
      }, intervalMs);
    });
  }

  /**
   * Wait for ANY of several selectors to appear. Returns the first match.
   * @param {string[]}    selectors   - Array of CSS selectors to try.
   * @param {number}      [timeoutMs=15000]
   * @returns {Promise<{element: Element, selector: string}>}
   */
  function waitForAnyElement(selectors, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      // Check immediately
      for (const sel of selectors) {
        const el = document.querySelector(sel);
        if (el) return resolve({ element: el, selector: sel });
      }

      const startTime = Date.now();
      const timer = setInterval(() => {
        for (const sel of selectors) {
          const el = document.querySelector(sel);
          if (el) {
            clearInterval(timer);
            return resolve({ element: el, selector: sel });
          }
        }
        if (Date.now() - startTime > timeoutMs) {
          clearInterval(timer);
          reject(new Error(`waitForAnyElement timed out (${timeoutMs}ms): ${selectors.join(", ")}`));
        }
      }, 500);
    });
  }

  /**
   * Wait for an element whose text content includes `text`.
   * @param {string} text       - Substring to search for.
   * @param {string} [tag]     - Optional tag filter (e.g. "span", "div").
   * @param {number} [timeoutMs=10000]
   * @returns {Promise<Element>}
   */
  function waitForElementWithText(text, tag = "", timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      const check = () => {
        const candidates = tag
          ? document.querySelectorAll(tag)
          : document.querySelectorAll("*");
        for (const el of candidates) {
          if (el.textContent && el.textContent.includes(text)) return el;
        }
        return null;
      };

      const existing = check();
      if (existing) return resolve(existing);

      const startTime = Date.now();
      const timer = setInterval(() => {
        const el = check();
        if (el) {
          clearInterval(timer);
          resolve(el);
        } else if (Date.now() - startTime > timeoutMs) {
          clearInterval(timer);
          reject(new Error(`waitForElementWithText timed out: "${text}"`));
        }
      }, 500);
    });
  }

  /* ------------------------------------------------------------------ */
  /*  ERROR LOGGING                                                      */
  /* ------------------------------------------------------------------ */

  /**
   * Structured error log.  Persists to chrome.storage.local for later review
   * and also prints to the console.
   *
   * @param {string} context - Human-readable label (e.g. "content.js:createPost").
   * @param {Error|string} error - The error object or message.
   * @param {object} [extra={}] - Additional metadata.
   */
  function logError(context, error, extra = {}) {
    const entry = {
      timestamp: new Date().toISOString(),
      context,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      ...extra,
    };

    // Console output
    console.error(`[AutoPoster][${context}]`, entry);

    // Persist to storage (cap at 200 entries)
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get({ errorLog: [] }, ({ errorLog }) => {
          errorLog.push(entry);
          if (errorLog.length > 200) errorLog.splice(0, errorLog.length - 200);
          chrome.storage.local.set({ errorLog });
        });
      }
    } catch (_) {
      // Storage might be unavailable in some contexts
    }
  }

  /**
   * Append an info-level status message to chrome.storage.local.
   * @param {string} message
   */
  function logInfo(message) {
    const entry = {
      timestamp: new Date().toISOString(),
      level: "info",
      message,
    };
    console.log(`[AutoPoster] ${message}`);

    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get({ statusLog: [] }, ({ statusLog }) => {
          statusLog.push(entry);
          if (statusLog.length > 500) statusLog.splice(0, statusLog.length - 500);
          chrome.storage.local.set({ statusLog });
        });
      }
    } catch (_) { /* noop */ }
  }

  /* ------------------------------------------------------------------ */
  /*  CLIPBOARD FALLBACK                                                 */
  /* ------------------------------------------------------------------ */

  /**
   * Copy `text` to the system clipboard.  Used as a fallback when
   * automated posting fails, so the user can paste manually.
   *
   * @param {string} text - Content to copy.
   * @returns {Promise<boolean>} - true if copy succeeded.
   */
  async function copyToClipboard(text) {
    try {
      // Modern API (works in content scripts)
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
      // Fallback: hidden textarea
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch (err) {
      logError("utils:copyToClipboard", err);
      return false;
    }
  }

  /* ------------------------------------------------------------------ */
  /*  BASE64 ↔ FILE CONVERSION                                          */
  /* ------------------------------------------------------------------ */

  /**
   * Convert a raw base64 string (no prefix) to a File object.
   * Works in content scripts where File/Blob are available.
   *
   * @param {string} base64    - Raw base64 data (no data: prefix).
   * @param {string} filename  - Output file name.
   * @param {string} mimeType  - e.g. "image/jpeg".
   * @returns {File}
   */
  function base64ToFile(base64, filename, mimeType) {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return new File([bytes], filename, { type: mimeType });
  }

  /**
   * Fetch an image and return its raw base64 representation.
   * Designed for use in the MV3 service worker (no Blob/FileReader).
   *
   * @param {string} url - Image URL.
   * @returns {Promise<{base64: string, mimeType: string}>}
   */
  async function fetchImageAsBase64(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Fetch failed: ${response.status} ${url}`);

    const mimeType = response.headers.get("Content-Type") || "image/jpeg";
    const arrayBuffer = await response.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);

    // Convert to binary string in 32 KB chunks to avoid call-stack overflow
    const chunkSize = 0x8000;
    let binary = "";
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(
        null,
        bytes.subarray(i, Math.min(i + chunkSize, bytes.length))
      );
    }
    return { base64: btoa(binary), mimeType };
  }

  /* ------------------------------------------------------------------ */
  /*  TEXT FORMATTING                                                    */
  /* ------------------------------------------------------------------ */

  /**
   * Build the final post text from automobile data.
   * Uses group_post_text if available, otherwise composes from fields.
   *
   * @param {object} autoData - Serialized Automobile from Django API.
   * @param {object} payload  - Payload from automation-data endpoint.
   * @returns {string}
   */
  function buildPostText(autoData, payload) {
    // Prefer the pre-written group_post_text / payload.message
    if (payload && payload.message) return payload.message;
    if (autoData.group_post_text) return autoData.group_post_text;

    // Compose from fields
    const parts = [];
    if (autoData.title) parts.push(`🚗 ${autoData.title}`);
    if (autoData.year || autoData.make || autoData.model) {
      parts.push(`${autoData.year || ""} ${autoData.make || ""} ${autoData.model || ""}`.trim());
    }
    if (autoData.price) parts.push(`💰 Price: $${Number(autoData.price).toLocaleString()}`);
    if (autoData.vehicle_type) parts.push(`🏷 Type: ${autoData.vehicle_type}`);
    if (autoData.location) parts.push(`📍 Location: ${autoData.location}`);
    if (autoData.description) parts.push(`\n${autoData.description}`);

    // Append image URLs as text if image upload fails
    if (autoData.all_image_urls && autoData.all_image_urls.length > 0) {
      parts.push(`\n📸 Images:\n${autoData.all_image_urls.join("\n")}`);
    }

    return parts.join("\n");
  }

  /* ------------------------------------------------------------------ */
  /*  PUBLIC API                                                         */
  /* ------------------------------------------------------------------ */

  return {
    delay,
    randomDelay,
    waitForElement,
    waitForAnyElement,
    waitForElementWithText,
    logError,
    logInfo,
    copyToClipboard,
    base64ToFile,
    fetchImageAsBase64,
    buildPostText,
  };
})();

// Make available as a global for content scripts
if (typeof window !== "undefined") {
  window.AutoPosterUtils = Utils;
}