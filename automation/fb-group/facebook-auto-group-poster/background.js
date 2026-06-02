chrome.runtime.onInstalled.addListener(() => {
    console.log("Facebook Group Poster Installed");
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

    if (message.type === "OPEN_GROUP_TABS") {

        const groups = message.groups || [];
        const automobile = message.automobile;

        openGroupsSequentially(groups, automobile);

        sendResponse({
            success: true
        });
    }

    return true;
});

async function openGroupsSequentially(groups, automobile) {

    const MAX_GROUPS_PER_BATCH = 10;

    const limitedGroups = groups.slice(0, MAX_GROUPS_PER_BATCH);

    for (let i = 0; i < limitedGroups.length; i++) {

        const groupUrl = limitedGroups[i];

        try {

            const tab = await chrome.tabs.create({
                url: groupUrl,
                active: false
            });

            console.log("Opened group:", groupUrl);

            await delay(15000);

            chrome.tabs.sendMessage(tab.id, {
                type: "START_POSTING",
                automobile: automobile
            });

            await delay(30000);

        } catch (error) {

            console.error("Failed group posting:", error);
        }
    }
}

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}