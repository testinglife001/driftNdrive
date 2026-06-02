/**
 * Utility functions for DOM interaction and timing.
 */
const Utils = {
    // Artificial delay to simulate human typing/waiting
    sleep: (ms) => new Promise(resolve => setTimeout(resolve, ms)),

    // High-performance element waiter
    waitForSelector: async (selector, timeout = 10000) => {
        const start = Date.now();
        while (Date.now() - start < timeout) {
            const el = document.querySelector(selector);
            if (el) return el;
            await new Promise(r => setTimeout(r, 500));
        }
        return null;
    },

    // Log errors to a centralized format
    logError: (message, details) => {
        console.error(`[Poster Extension] ${message}`, details);
    }
};