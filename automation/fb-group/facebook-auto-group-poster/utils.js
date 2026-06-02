// utils.js
async function waitForElement(selector, timeout = 30000) {

    return new Promise((resolve, reject) => {

        const interval = 500;

        let elapsed = 0;

        const timer = setInterval(() => {

            const element = document.querySelector(selector);

            if (element) {

                clearInterval(timer);

                resolve(element);
            }

            elapsed += interval;

            if (elapsed >= timeout) {

                clearInterval(timer);

                reject(`Element not found: ${selector}`);
            }

        }, interval);
    });
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function simulateTyping(element, text) {

    element.focus();

    for (const char of text) {

        element.dispatchEvent(new InputEvent("input", {
            bubbles: true,
            data: char
        }));

        document.execCommand("insertText", false, char);

        await sleep(20);
    }
}

async function copyToClipboard(text) {

    try {

        await navigator.clipboard.writeText(text);

        return true;

    } catch (error) {

        console.error(error);

        return false;
    }
}
