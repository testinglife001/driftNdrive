from __future__ import annotations

INIT_SCRIPT = r"""
(() => {
  const define = (obj, key, value) => {
    try {
      Object.defineProperty(obj, key, { get: () => value, configurable: true });
    } catch (e) {}
  };

  define(navigator, 'webdriver', undefined);
  define(navigator, 'languages', ['en-US', 'en']);
  define(navigator, 'platform', 'Win32');
  define(navigator, 'hardwareConcurrency', 8);
  define(navigator, 'deviceMemory', 8);

  if (!window.chrome) {
    window.chrome = { runtime: {} };
  } else if (!window.chrome.runtime) {
    window.chrome.runtime = {};
  }

  const originalQuery = window.navigator.permissions && window.navigator.permissions.query;
  if (originalQuery) {
    window.navigator.permissions.query = (parameters) =>
      parameters.name === 'notifications'
        ? Promise.resolve({ state: Notification.permission })
        : originalQuery(parameters);
  }

  window.__automationPendingRequests = 0;
  const originalFetch = window.fetch;
  if (originalFetch) {
    window.fetch = async (...args) => {
      window.__automationPendingRequests += 1;
      try {
        return await originalFetch(...args);
      } finally {
        window.__automationPendingRequests -= 1;
      }
    };
  }

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function(...args) {
    this.__automationTracked = true;
    return originalOpen.apply(this, args);
  };
  XMLHttpRequest.prototype.send = function(...args) {
    if (this.__automationTracked) {
      window.__automationPendingRequests += 1;
      this.addEventListener('loadend', () => {
        window.__automationPendingRequests -= 1;
      }, { once: true });
    }
    return originalSend.apply(this, args);
  };
})();
"""


async def apply_anti_detection(context) -> None:
    await context.add_init_script(INIT_SCRIPT)

