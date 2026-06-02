

/**
 * utils.js
 * Shared helper utilities.
 */

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitForElement(selector, timeout = 30000) {

    const start = Date.now();

    while (Date.now() - start < timeout) {

        const element = document.querySelector(selector);

        if (element) {
            return element;
        }

        await delay(1000);
    }

    return null;
}

function simulateInput(element, value) {

    element.focus();

    element.value = value;

    element.dispatchEvent(new Event("input", {
        bubbles: true
    }));
}

function copyToClipboard(text) {

    navigator.clipboard.writeText(text);
}


