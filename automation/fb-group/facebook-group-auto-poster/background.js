

/**
 * background.js
 * Handles opening tabs and communication between popup and content scripts.
 */

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {

    if (request.action === "openGroupTabs") {

        const { groups, automobile } = request;

        openGroupsSequentially(groups, automobile);

        sendResponse({
            success: true
        });
    }

    return true;
});

async function openGroupsSequentially(groups, automobile) {

    for (let i = 0; i < groups.length; i++) {

        const groupUrl = groups[i];

        try {

            const tab = await chrome.tabs.create({
                url: groupUrl,
                active: false
            });

            console.log("Opened group:", groupUrl);

            await waitForTabComplete(tab.id);

            chrome.tabs.sendMessage(tab.id, {
                action: "createFacebookPost",
                automobile
            });

            // Delay between posts
            await delay(randomDelay(25000, 45000));

        } catch (error) {

            console.error("Failed posting to group:", groupUrl, error);
        }
    }
}

function waitForTabComplete(tabId) {

    return new Promise((resolve) => {

        chrome.tabs.onUpdated.addListener(function listener(id, info) {

            if (id === tabId && info.status === "complete") {

                chrome.tabs.onUpdated.removeListener(listener);

                resolve();
            }
        });
    });
}

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function randomDelay(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}
