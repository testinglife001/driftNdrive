/**
 * content.js
 * Handles DOM manipulation on the Facebook Group page.
 * Simulates human typing and clicking to comply with Facebook's automation policies.
 */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'fillPostForm') {
    handleFacebookPost(message.payload)
      .then(result => sendResponse(result))
      .catch(error => sendResponse({ success: false, message: error.message }));
    return true; // Indicates async response
  }
});

async function handleFacebookPost(payload) {
  const U = window.AutoPosterUtils;
  try {
    // Step 1: Click "Create Post" or "Discussion" tab to open composer
    // Facebook UI changes often; we try multiple selectors
    const composerTrigger = await U.waitForElement('[aria-label="Create a post"], [aria-label="Create post"], [data-testid="group-inline-create-post-button"]', 8000);
    composerTrigger.click();
    await U.randomDelay(1500, 2500);

    // Step 2: Locate the text input area (contenteditable div)
    const textInput = await U.waitForElement('[contenteditable="true"][role="textbox"], [aria-label="Create a public post…"]', 8000);
    
    // Step 3: Format the post content
    // The Django payload provides the message. We append image URLs as text since automated file upload is brittle/unreliable in DOM.
    let postText = payload.message || "";
    if (payload.photos && payload.photos.length > 0) {
      postText += "\n\n📸 Images:\n" + payload.photos.join("\n");
    }

    await U.simulateTyping(textInput, postText);
    await U.randomDelay(1000, 2000);

    // Step 4: Click the Post button
    const postButton = await U.waitForElement('[aria-label="Post"], [aria-label="Post "]', 5000);
    
    // Check if button is disabled (group requires admin approval)
    if (postButton.getAttribute('aria-disabled') === 'true') {
      throw new Error('Post button is disabled. Group may require admin approval or missing content.');
    }

    postButton.click();
    await U.randomDelay(2000, 3000);

    // Step 5: Verify if the composer closed (success indicator)
    try {
      // If the textbox is gone or dialog is gone, it's a success
      await U.waitForElement('[role="dialog"]', 2000); // if dialog stays, might be an issue
      // Check for specific approval notice
      const bodyText = document.body.innerText;
      if (bodyText.includes("pending approval") || bodyText.includes("post is pending")) {
        return { success: true, message: "Post submitted, pending admin approval." };
      }
      return { success: false, message: "Composer still open after clicking Post." };
    } catch (e) {
      // Element not found implies the dialog closed, hence success
      return { success: true, message: "Post successfully published." };
    }

  } catch (error) {
    U.logError('ContentScript', error);
    
    // Fallback: Copy to clipboard for manual posting if automation fails
    try {
      let fallbackText = payload.message || "";
      if (payload.photos && payload.photos.length > 0) {
        fallbackText += "\n\n📸 Images:\n" + payload.photos.join("\n");
      }
      await navigator.clipboard.writeText(fallbackText);
      return { success: false, message: `Automation failed (${error.message}). Content copied to clipboard for manual pasting.` };
    } catch (clipErr) {
      return { success: false, message: `Automation failed and clipboard fallback failed: ${error.message}` };
    }
  }
}