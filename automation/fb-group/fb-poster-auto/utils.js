/**
 * utils.js — Shared Helper Functions for AutoPoster Extension
 *
 * This file is loaded before content.js (and can be imported by
 * other scripts) to provide common utility functions.
 *
 * Contents:
 *   - sleep / randomDelay    — Promise-based delay helpers
 *   - waitForElement         — Poll until a DOM element appears
 *   - waitForAnyElement      — Poll until any of several selectors matches
 *   - isElementVisible       — Visibility check
 *   - log                    — Prefixed console logger
 *   - safeExecute            — Generic try/catch wrapper
 */

/* ──────────────────── Delay Helpers ──────────────────── */

/**
 * Return a Promise that resolves after `ms` milliseconds.
 * @param {number} ms
 * @returns {Promise<void>}
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Return a Promise that resolves after a random delay between `min` and `max` ms.
 * Useful for simulating human-like timing between automated actions.
 *
 * @param {number} [min=1000]
 * @param {number} [max=3000]
 * @returns {Promise<void>}
 */
function randomDelay(min = 1000, max = 3000) {
  const ms = Math.floor(Math.random() * (max - min + 1)) + min;
  return sleep(ms);
}

/* ──────────────── Element Detection ──────────────── */

/**
 * Wait until an element matching `selector` appears in the DOM and is visible.
 * Polls every `intervalMs` until `timeoutMs` is reached.
 *
 * @param {string} selector     — CSS selector
 * @param {number} [timeoutMs=10000]
 * @param {number} [intervalMs=500]
 * @returns {Promise<Element|null>} — The found element, or null on timeout
 */
async function waitForElement(selector, timeoutMs = 10000, intervalMs = 500) {
  const startTime = Date.now();
  while (Date.now() - startTime < timeoutMs) {
    const el = document.querySelector(selector);
    if (el && isElementVisible(el)) return el;
    await sleep(intervalMs);
  }
  return null;
}

/**
 * Wait until any element matching one of the provided selectors appears.
 * Returns the first visible match.
 *
 * @param {string[]} selectors  — Ordered list of CSS selectors to try
 * @param {number} [timeoutMs=10000]
 * @param {number} [intervalMs=500]
 * @returns {Promise<Element|null>}
 */
async function waitForAnyElement(selectors, timeoutMs = 10000, intervalMs = 500) {
  const startTime = Date.now();
  while (Date.now() - startTime < timeoutMs) {
    for (const selector of selectors) {
      try {
        const el = document.querySelector(selector);
        if (el && isElementVisible(el)) return el;
      } catch (_) {
        // Invalid selector — skip silently
      }
    }
    await sleep(intervalMs);
  }
  return null;
}

/**
 * Check whether an element is currently visible on the page.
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

/* ──────────────────── Logging ──────────────────── */

/**
 * Prefixed, level-aware console logger.
 *
 * @param {string} message
 * @param {'info'|'warn'|'error'|'debug'} [level='info']
 */
function log(message, level = 'info') {
  const prefix = '[AutoPoster]';
  const timestamp = new Date().toISOString();
  const formatted = `${prefix} [${timestamp}] ${message}`;

  switch (level) {
    case 'error':
      console.error(formatted);
      break;
    case 'warn':
      console.warn(formatted);
      break;
    case 'debug':
      console.debug(formatted);
      break;
    default:
      console.log(formatted);
  }
}

/* ──────────────── Error Handling ──────────────── */

/**
 * Execute an async function with a try/catch wrapper.
 * Returns a tuple [result, error] for ergonomic error handling.
 *
 * @template T
 * @param {() => Promise<T>} fn
 * @returns {Promise<[T|null, Error|null]>}
 */
async function safeExecute(fn) {
  try {
    const result = await fn();
    return [result, null];
  } catch (err) {
    return [null, err instanceof Error ? err : new Error(String(err))];
  }
}