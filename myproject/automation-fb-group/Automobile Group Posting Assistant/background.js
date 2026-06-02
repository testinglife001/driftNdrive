const POST_DELAY_MS = 30000;

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {

    if (msg.action === "OPEN_GROUPS") {
        openGroups(msg.groups, msg.payload);
    }

    return true;
});

async function openGroups(groups, payload) {

    for (const url of groups) {

        const tab = await chrome.tabs.create({
            url: url,
            active: false
        });

        await sleep(POST_DELAY_MS);

        chrome.tabs.sendMessage(tab.id, {
            action: "SHOW_POST_ASSISTANT",
            payload
        });
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}   