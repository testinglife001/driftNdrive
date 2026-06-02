

/**
 * content.js
 * Handles Facebook DOM interaction.
 */

chrome.runtime.onMessage.addListener(async (request) => {

    if (request.action === "createFacebookPost") {

        const automobile = request.automobile;

        try {

            await createPost(automobile);

        } catch (error) {

            console.error("Post creation failed:", error);

            fallbackCopy(automobile);
        }
    }
});

async function createPost(automobile) {

    const createPostButton = await waitForElement(
        '[aria-label="Create a public post"]'
    );

    if (!createPostButton) {

        throw new Error("Create post button not found.");
    }

    createPostButton.click();

    await delay(5000);

    const postBox = document.querySelector('[role="textbox"]');

    if (!postBox) {

        throw new Error("Post textbox not found.");
    }

    const content = formatAutomobileContent(automobile);

    simulateRichTextInput(postBox, content);

    await delay(3000);

    const postButton = Array.from(
        document.querySelectorAll('div[aria-label="Post"]')
    )[0];

    if (!postButton) {

        throw new Error("Post button not found.");
    }

    postButton.click();

    console.log("Post submitted.");
}

function formatAutomobileContent(auto) {

    return `
${auto.title}

Make: ${auto.make}
Model: ${auto.model}
Brand: ${auto.brand}

Price: ${auto.price}

Features:
${auto.features}

Description:
${auto.description}

Images:
${auto.image_urls.join("\n")}
    `;
}

function simulateRichTextInput(element, text) {

    element.focus();

    document.execCommand("insertText", false, text);
}

function fallbackCopy(automobile) {

    const content = formatAutomobileContent(automobile);

    copyToClipboard(content);

    alert(
        "Automation failed. Post content copied to clipboard for manual posting."
    );
}
