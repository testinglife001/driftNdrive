// content.js
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

    if (message.type === "START_POSTING") {

        startPosting(message.automobile);
    }
});

async function startPosting(automobile) {

    try {

        console.log("Starting FB posting");

        await sleep(10000);

        const createPostButton = await findCreatePostButton();

        if (!createPostButton) {

            fallbackClipboard(automobile);

            return;
        }

        createPostButton.click();

        await sleep(5000);

        const editor = await findPostEditor();

        if (!editor) {

            fallbackClipboard(automobile);

            return;
        }

        const content = buildPostContent(automobile);

        await simulateTyping(editor, content);

        await sleep(3000);

        const submitButton = await findSubmitButton();

        if (!submitButton) {

            console.log("Submit button not found");

            fallbackClipboard(automobile);

            return;
        }

        if (submitButton.disabled) {

            console.log("Posting disabled or requires approval");

            fallbackClipboard(automobile);

            return;
        }

        submitButton.click();

        console.log("Post submitted");

    } catch (error) {

        console.error(error);

        fallbackClipboard(automobile);
    }
}

async function findCreatePostButton() {

    const possibleSelectors = [
        '[aria-label="Create a public post…"]',
        '[aria-label="Write something"]',
        '[role="button"]'
    ];

    for (const selector of possibleSelectors) {

        const element = document.querySelector(selector);

        if (element) {
            return element;
        }
    }

    return null;
}

async function findPostEditor() {

    const selectors = [
        '[role="textbox"]',
        'div[contenteditable="true"]'
    ];

    for (const selector of selectors) {

        try {

            const element = await waitForElement(selector, 15000);

            if (element) {
                return element;
            }

        } catch (error) {}
    }

    return null;
}

async function findSubmitButton() {

    const buttons = document.querySelectorAll('[role="button"]');

    for (const button of buttons) {

        const text = button.innerText?.toLowerCase();

        if (
            text?.includes("post") ||
            text?.includes("publish")
        ) {
            return button;
        }
    }

    return null;
}

function buildPostContent(auto) {

    let imageText = "";

    if (auto.images && auto.images.length) {

        imageText = auto.images.join("\n");
    }

    return `
🚗 ${auto.title}

🏷 Brand: ${auto.brand}
🚘 Model: ${auto.model}
💰 Price: ${auto.price}

✨ Features:
${auto.features}

📝 Description:
${auto.description}

📸 Images:
${imageText}
    `;
}

async function fallbackClipboard(automobile) {

    const content = buildPostContent(automobile);

    await copyToClipboard(content);

    alert("Automation failed. Content copied to clipboard.");
}
