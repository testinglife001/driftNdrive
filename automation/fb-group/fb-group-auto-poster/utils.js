/**
 * utils.js — Shared Helper Functions for AutoPost Extension
 *
 * PURPOSE:
 *   Provides reusable utility functions for timing, DOM element
 *   detection, logging, and error handling.  Loaded before content.js
 *   via the manifest content_scripts declaration, and can also be
 *   imported by other extension scripts as needed.
 *
 * CONTENTS:
 *   - sleep()            — Promise-based delay
 *   - randomDelay()      — Randomised delay for human-like timing
 *   - waitForElement()   — Poll until a single selector matches
 *   - waitForAnyElement()— Poll until any of several selectors matches
 *   - isElementVisible() — Visibility check (dimensions, display, opacity)
 *   - log()              — Prefixed, level-aware console logger
 *   - safeExecute()      — Generic try/catch wrapper returning [result, error]
 */

/* ======================================================================
   DELAY HELPERS
   ====================================================================== */

/**
 * Return a Promise that resolves after the specified number of milliseconds.
 *
 * @param {number} ms — Delay in milliseconds.
 * @returns {Promise<void>}
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Return a Promise that resolves after a random delay between `min` and
 * `max` milliseconds.  Used to simulate human-like timing between
 * automated actions, which is critical for Facebook compliance.
 *
 * @param {number} [min=1000] — Minimum delay in milliseconds.
 * @param {number} [max=3000] — Maximum delay in milliseconds.
 * @returns {Promise<void>}
 */
function randomDelay(min = 1000, max = 3000) {
  const ms = Math.floor(Math.random() * (max - min + 1)) + min;
  return sleep(ms);
}

/* ======================================================================
   ELEMENT DETECTION
   ====================================================================== */

/**
 * Wait until an element matching `selector` appears in the DOM and is
 * visible. Polls every `intervalMs` until `timeoutMs` is reached.
 *
 * @param {string} selector      — CSS selector to match.
 * @param {number} [timeoutMs=10000]  — Maximum wait time in milliseconds.
 * @param {number} [intervalMs=500]   — Polling interval in milliseconds.
 * @returns {Promise<Element|null>}   — The found element, or null on timeout.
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
 * Wait until any element matching one of the provided selectors appears
 * and is visible. Returns the first visible match.
 *
 * @param {string[]} selectors    — Ordered list of CSS selectors to try.
 * @param {number}   [timeoutMs=10000]  — Maximum wait time in milliseconds.
 * @param {number}   [intervalMs=500]   — Polling interval in milliseconds.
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
        /* Invalid selector — skip silently */
      }
    }
    await sleep(intervalMs);
  }
  return null;
}

/**
 * Check whether a DOM element is currently visible on the page.
 * Considers display, visibility, opacity, and dimensions.
 *
 * @param {Element} el — The element to check.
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

/* ======================================================================
   LOGGING
   ====================================================================== */

/**
 * Prefixed, level-aware console logger.  All log messages include the
 * extension name prefix and an ISO timestamp for easy filtering in
 * Chrome DevTools.
 *
 * @param {string}  message  — The message to log.
 * @param {'info'|'warn'|'error'|'debug'} [level='info'] — Log level.
 */
function log(message, level = 'info') {
  const prefix = '[AutoPost]';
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

/* ======================================================================
   ERROR HANDLING
   ====================================================================== */

/**
 * Execute an async function with a try/catch wrapper.
 * Returns a tuple [result, error] for ergonomic error handling without
 * nested try/catch blocks.
 *
 * @template T
 * @param {() => Promise<T>} fn — The async function to execute safely.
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