// Helper for introducing human-like variable delays
const delay = (ms) => new Promise(res => setTimeout(res, ms + Math.random() * 400));

// Simulates human-like character-by-character text typing
async function simulateTyping(element, text) {
  element.focus();
  element.value = ""; 
  for (let i = 0; i < text.length; i++) {
    element.value += text[i];
    element.dispatchEvent(new Event('input', { bubbles: true }));
    await delay(60); // Typist speed delay
  }
  element.dispatchEvent(new Event('change', { bubbles: true }));
  await delay(500);
}

// React Dropdown Selection automation
async function selectDropdownOption(labelPattern, optionText) {
  // Find dropdown element containing matching text label
  const labels = Array.from(document.querySelectorAll('label'));
  const targetLabel = labels.find(el => el.textContent.toLowerCase().includes(labelPattern.toLowerCase()));
  
  if (!targetLabel) return false;
  
  const combobox = targetLabel.querySelector('[role="combobox"]') || targetLabel.nextElementSibling?.querySelector('[role="combobox"]');
  if (!combobox) return false;

  combobox.click(); // Open dropdown menu
  await delay(1200); // Wait for React to render elements

  // Target matching option items
  const options = Array.from(document.querySelectorAll('[role="option"], [role="listbox"] span'));
  const targetOption = options.find(el => el.textContent.trim().toLowerCase() === optionText.toLowerCase());

  if (targetOption) {
    targetOption.click();
    await delay(800);
    return true;
  }
  return false;
}

// Downloads imagery from URLs (Cloudinary/Django Media) and attaches to File input element
async function injectImages(fileInput, urls) {
  const dataTransfer = new DataTransfer();

  for (let i = 0; i < urls.length; i++) {
    try {
      updatePopupStatus(`Downloading image ${i+1}/${urls.length}...`);
      const response = await fetch(urls[i]);
      const blob = await response.blob();
      
      // Extract file name or fall back to template generic 
      const filename = urls[i].split('/').pop().split('?')[0] || `vehicle_img_${i}.jpg`;
      const file = new File([blob], filename, { type: blob.type });
      
      dataTransfer.items.add(file);
    } catch (err) {
      console.error("Failed to process image dependency asset:", urls[i], err);
    }
  }

  fileInput.files = dataTransfer.files;
  fileInput.dispatchEvent(new Event('change', { bubbles: true }));
  updatePopupStatus("Images successfully uploaded!");
  await delay(2000);
}

function updatePopupStatus(text) {
  chrome.runtime.sendMessage({ action: "UPDATE_STATUS", text: text });
}

// Master automation coordinator
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "EXECUTE_FILL") {
    chrome.storage.local.get(['currentVehicle'], async (result) => {
      const data = result.currentVehicle;
      if (!data) return;

      try {
        updatePopupStatus("Starting automation... Filling fields.");
        
        // Find Inputs using reliable aria labels / placeholders
        const titleInput = document.querySelector('label[aria-label="Title"] input, label[aria-label="title"] input');
        if (titleInput) await simulateTyping(titleInput, data.title);

        const priceInput = document.querySelector('label[aria-label="Price"] input');
        if (priceInput) await simulateTyping(priceInput, data.price.toString());

        const descInput = document.querySelector('label[aria-label="Description"] textarea');
        if (descInput) await simulateTyping(descInput, data.description);

        // Handle React Dropdowns
        updatePopupStatus("Selecting dropdown characteristics...");
        await selectDropdownOption("Vehicle type", data.vehicle_type);
        await selectDropdownOption("Year", data.year.toString());
        await selectDropdownOption("Make", data.brand);
        await selectDropdownOption("Model", data.model);

        // Upload Phase
        updatePopupStatus("Locating image fields...");
        const fileInput = document.querySelector('input[type="file"][multiple]');
        if (fileInput && data.images && data.images.length > 0) {
          await injectImages(fileInput, data.images);
        }

        updatePopupStatus("Form prepared! Please review before manual submission.");
      } catch (error) {
        updatePopupStatus(`Error encountered: ${error.message}`);
      }
    });
  }
});