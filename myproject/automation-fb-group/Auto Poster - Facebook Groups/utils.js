/**
 * utils.js
 * Shared helper functions for the Auto Poster extension.
 * Focuses on human-like simulation and robust DOM detection.
 */

const AutoPosterUtils = {
  /**
   * Introduces a random delay to simulate human interaction and comply with rate limits.
   * @param {number} min - Minimum milliseconds
   * @param {number} max - Maximum milliseconds
   */
  randomDelay: (min = 1000, max = 3000) => {
    const delay = Math.floor(Math.random() * (max - min + 1)) + min;
    return new Promise(resolve => setTimeout(resolve, delay));
  },

  /**
   * Waits for a DOM element to appear using a MutationObserver (more efficient than polling).
   * @param {string} selector - CSS selector or XPATH (adapt as needed)
   * @param {number} timeout - Timeout in milliseconds
   */
  waitForElement: (selector, timeout = 10000) => {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(selector);
      if (existing) return resolve(existing);

      const observer = new MutationObserver(() => {
        const element = document.querySelector(selector);
        if (element) {
          observer.disconnect();
          resolve(element);
        }
      });

      observer.observe(document.body, { childList: true, subtree: true });

      setTimeout(() => {
        observer.disconnect();
        reject(new Error(`Element ${selector} not found within ${timeout}ms`));
      }, timeout);
    });
  },

  /**
   * Simulates human typing into a contenteditable div (Facebook's composer).
   * @param {HTMLElement} element - The target input element
   * @param {string} text - The text to type
   */
  simulateTyping: async (element, text) => {
    element.focus();
    await AutoPosterUtils.randomDelay(300, 600);
    
    // Using execCommand to simulate actual input events that React/Listens track
    document.execCommand('insertText', false, text);
    await AutoPosterUtils.randomDelay(500, 1000);
  },

  /**
   * Logs errors to the console and could be extended to send logs to the Django backend.
   * @param {string} context - Where the error occurred
   * @param {Error|string} error - The error object
   */
  logError: (context, error) => {
    console.error(`[AutoPoster Error][${context}]`, error);
    // Future: Send to Django /automation/callback/ endpoint for logging
  }
};

// Export for potential use in other extension contexts
if (typeof window !== 'undefined') window.AutoPosterUtils = AutoPosterUtils;