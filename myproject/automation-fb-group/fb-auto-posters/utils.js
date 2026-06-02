// utils.js - Helpers
const Utils = {
    waitForElement: (selector, timeout = 10000) => {
        return new Promise((resolve, reject) => {
            const interval = setInterval(() => {
                const el = document.querySelector(selector);
                if (el) {
                    clearInterval(interval);
                    resolve(el);
                }
            }, 500);
            setTimeout(() => { clearInterval(interval); reject(); }, timeout);
        });
    },
    
    randomDelay: (min, max) => new Promise(r => setTimeout(r, Math.random() * (max - min) + min))
};