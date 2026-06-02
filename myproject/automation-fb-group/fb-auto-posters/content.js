// content.js - DOM Interaction
chrome.runtime.onMessage.addListener(async (request) => {
    if (request.action === "EXECUTE_POST") {
        try {
            const { activeListing } = await chrome.storage.local.get("activeListing");
            if (!activeListing) return;

            // 1. Click "Write something..." or "Create Post"
            const postTrigger = await Utils.waitForElement('div[role="button"] span:contains("Write something")');
            postTrigger.click();

            // 2. Wait for modal and fill text
            const textbox = await Utils.waitForElement('div[role="textbox"]');
            
            const content = `
                ${activeListing.make} ${activeListing.model} (${activeListing.year})
                Price: $${activeListing.price}
                Features: ${activeListing.features.join(", ")}
                Description: ${activeListing.description}
                Photos: ${activeListing.images.join(", ")}
            `;

            // Use Clipboard fallback if focus fails
            textbox.focus();
            document.execCommand('insertText', false, content);

            // 3. Fallback Mechanism: Log to console and copy to clipboard if UI fails
            console.log("Posting content prepared for:", activeListing.model);
            
            // Note: Automated 'Submit' clicking is risky. 
            // We suggest a manual final click or a very delayed simulation.
            // const submitBtn = document.querySelector('div[aria-label="Post"]');
            // submitBtn.click();

        } catch (error) {
            console.error("Automation failed. Manual intervention required.", error);
            alert("Automation encountered an issue. Please paste content manually.");
        }
    }
});