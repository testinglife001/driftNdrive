chrome.runtime.onMessage.addListener(async (request, sender, sendResponse) => {
    if (request.action === "FILL_POST") {
        try {
            await automateFacebookPost(request.content);
        } catch (err) {
            handleFailure(request.content);
        }
    }
});

async function automateFacebookPost(data) {
    // 1. Find and click the "Write something..." trigger
    const selectors = [
        'div[role="button"] span:contains("Write something...")',
        'div[aria-label*="Create a public post"]',
        'span:contains("Create a public post")'
    ];
    
    // Attempt to find the trigger
    let postTrigger = [...document.querySelectorAll('div[role="button"]')]
        .find(el => el.innerText.includes("Write something") || el.innerText.includes("Create a public post"));

    if (postTrigger) {
        postTrigger.click();
        await Utils.sleep(3000); // Wait for modal
    }

    // 2. Find the textbox
    const textBox = await Utils.waitForSelector('div[role="textbox"]');
    if (!textBox) throw new Error("Textbox not found");

    // 3. Construct the message
    const message = `${data.title}\n\nPrice: ${data.price}\nDetails: ${data.message}\n\nImages: ${data.photos.join(', ')}`;

    // 4. Simulate typing (standard value assignment doesn't trigger FB's React state)
    textBox.focus();
    document.execCommand('insertText', false, message);
    
    console.log("Post filled. Please review and click Post, or check for approval requirements.");
    
    // Optional: Auto-click Submit if you want full automation
    // const submitBtn = document.querySelector('div[aria-label="Post"]');
    // if(submitBtn) submitBtn.click();
}

function handleFailure(data) {
    const fallbackText = `${data.title} - ${data.message}`;
    navigator.clipboard.writeText(fallbackText);
    alert("Automation failed to find the post box. The listing details have been copied to your clipboard for manual pasting.");
}