chrome.runtime.onMessage.addListener(async (message) => {

    if (message.action === "LOAD_AUTOMOBILE") {

        const response = await fetch(
            `http://localhost:8000/api/automobile/${message.automobileId}/automation-data/?mode=marketplace_listing`
        );

        const data = await response.json();

        await fillMarketplaceForm(data.payload);
    }
});