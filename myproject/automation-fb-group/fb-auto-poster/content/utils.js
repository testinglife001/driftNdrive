/**
 * utils.js — Shared helper functions for the content script.
 *
 * Provides reusable utilities for:
 *  - Randomised delays (anti-detection)
 *  - DOM element detection with retry/timeout
 *  - Logging to the extension's console
 *  - Text sanitisation
 */

/* ═══════════════════════ Delays ════════════════════════════════ */

/**
 * Simple promise-based delay.
 * @param {number} ms — Milliseconds to wait.
 */
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Wait for a random duration within a range.
 * Adds jitter to make automated actions look more human.
 * @param {number} minMs — Minimum wait in ms.
 * @param {number} maxMs — Maximum wait in ms.
 */
const randomDelay = (minMs, maxMs) => {
  const ms = minMs + Math.random() * (maxMs - minMs);
  return delay(ms);
};

/**
 * Wait with exponential back-off between retries.
 * Useful when waiting for dynamic content that may take time to render.
 * @param {Function} fn        — Async function that returns truthy on success.
 * @param {number}   maxMs     — Total maximum wait time.
 * @param {number}   interval  — Initial polling interval in ms.
 * @returns {Promise<any>}     — The truthy result of fn, or null on timeout.
 */
async function waitFor(fn, maxMs = 15000, interval = 500) {
  const start = Date.now();
  let attempt = 0;

  while (Date.now() - start < maxMs) {
    try {
      const result = await fn();
      if (result) return result;
    } catch {
      // ignore — retry
    }
    attempt++;
    const backoff = Math.min(interval * Math.pow(1.5, attempt), 5000);
    await delay(backoff);
  }

  return null;
}

/* ═══════════════════════ DOM Helpers ═══════════════════════════ */

/**
 * Try multiple selectors until one matches.
 * @param {string[]} selectors  — CSS selectors in priority order.
 * @param {Element}  root       — Search root (defaults to document).
 * @returns {Element|null}
 */
function queryFirstMatch(selectors, root = document) {
  for (const sel of selectors) {
    try {
      const el = root.querySelector(sel);
      if (el) return el;
    } catch {
      // Invalid selector — skip
    }
  }
  return null;
}

/**
 * Wait for an element matching any of the selectors to appear in the DOM.
 * @param {string[]} selectors  — CSS selectors.
 * @param {number}   timeout    — Max wait in ms.
 * @param {Element}  root       — Search root.
 * @returns {Promise<Element|null>}
 */
async function waitForElement(selectors, timeout = 10000, root = document) {
  return waitFor(() => queryFirstMatch(selectors, root), timeout);
}

/**
 * Wait for an element to be removed from the DOM.
 * @param {string[]} selectors  — CSS selectors.
 * @param {number}   timeout    — Max wait in ms.
 * @returns {Promise<boolean>}  — True if removed within timeout.
 */
async function waitForElementRemoval(selectors, timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (!queryFirstMatch(selectors)) return true;
    await delay(500);
  }
  return false;
}

/* ═══════════════════════ Logging ═══════════════════════════════ */

/**
 * Log a message with the [AutoPoster] prefix.
 * @param {string} message
 * @param {'info'|'warn'|'error'|'success'} level
 */
function log(message, level = 'info') {
  const prefix = '[AutoPoster]';
  const styles = {
    info:    'color: #1877f2; font-weight: bold;',
    warn:    'color: #f39c12; font-weight: bold;',
    error:   'color: #e74c3c; font-weight: bold;',
    success: 'color: #2ecc71; font-weight: bold;'
  };
  console.log(`%c${prefix} ${message}`, styles[level] || styles.info);
}

/* ═══════════════════════ Text Helpers ══════════════════════════ */

/**
 * Truncate text to a maximum length, adding an ellipsis if needed.
 * @param {string} text
 * @param {number} maxLength
 * @returns {string}
 */
function truncateText(text, maxLength = 200) {
  if (!text || text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '…';
}

/**
 * Sanitize text for safe insertion into contenteditable.
 * Removes any script tags or event handler attributes.
 * @param {string} text
 * @returns {string}
 */
function sanitizeForContentEditable(text) {
  return text
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+="[^"]*"/gi, '')
    .replace(/on\w+='[^']*'/gi, '');
}

/**
 * Parse a URL and extract the Facebook group identifier.
 * @param {string} url — e.g. https://www.facebook.com/groups/123456/
 * @returns {string|null} — The group slug or ID.
 */
function extractGroupId(url) {
  try {
    const match = url.match(/facebook\.com\/groups\/([^/?#]+)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}