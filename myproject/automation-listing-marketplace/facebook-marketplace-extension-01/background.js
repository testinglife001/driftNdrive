const MAX_LISTINGS_PER_HOUR = 3;

let listingsThisHour = 0;

setInterval(() => {
    listingsThisHour = 0;
}, 60 * 60 * 1000);

chrome.runtime.onMessage.addListener(async (message) => {

    if (message.action === "START_AUTOMATION") {

        if (listingsThisHour >= MAX_LISTINGS_PER_HOUR) {

            alert("Rate limit reached");
            return;
        }

        listingsThisHour++;

        chrome.tabs.create({
            url: "https://www.facebook.com/marketplace/create/vehicle"
        }, (tab) => {

            setTimeout(() => {

                chrome.tabs.sendMessage(tab.id, {
                    action: "FILL_MARKETPLACE_FORM",
                    automobile: message.automobile
                });

            }, 8000);

        });
    }
});