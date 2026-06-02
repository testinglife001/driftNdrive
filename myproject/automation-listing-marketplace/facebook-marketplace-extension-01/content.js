async function randomDelay(min = 500, max = 1500) {

    return new Promise(resolve => {
        const delay = Math.floor(
            Math.random() * (max - min + 1) + min
        );

        setTimeout(resolve, delay);
    });
}

async function humanType(element, text) {

    element.focus();

    for (let char of text) {

        element.value += char;

        element.dispatchEvent(
            new Event("input", { bubbles: true })
        );

        await randomDelay(50, 140);
    }
}

async function fetchImageAsFile(url, filename) {

    const response = await fetch(url);

    const blob = await response.blob();

    return new File(
        [blob],
        filename,
        { type: blob.type }
    );
}

async function uploadImages(imageUrls) {

    console.log("Uploading images...");

    const fileInput = document.querySelector(
        'input[type="file"]'
    );

    if (!fileInput) {
        throw new Error("File input not found");
    }

    const dataTransfer = new DataTransfer();

    for (let i = 0; i < imageUrls.length; i++) {

        const file = await fetchImageAsFile(
            imageUrls[i].url,
            imageUrls[i].name || `image_${i}.jpg`
        );

        dataTransfer.items.add(file);

        await randomDelay(1000, 3000);
    }

    fileInput.files = dataTransfer.files;

    fileInput.dispatchEvent(
        new Event("change", { bubbles: true })
    );

    console.log("Images uploaded");
}

function getInputByLabel(labelText) {

    const labels = document.querySelectorAll("span");

    for (const label of labels) {

        if (
            label.innerText &&
            label.innerText.toLowerCase().includes(
                labelText.toLowerCase()
            )
        ) {

            const container = label.closest("div");

            if (!container) continue;

            const input = container.querySelector(
                'input, textarea'
            );

            if (input) return input;
        }
    }

    return null;
}

chrome.runtime.onMessage.addListener(async (message) => {

    if (message.action !== "FILL_MARKETPLACE_FORM") return;

    const auto = message.automobile;

    try {

        await randomDelay(5000, 9000);

        const titleInput = getInputByLabel("Title");

        if (titleInput) {
            await humanType(titleInput, auto.title);
        }

        await randomDelay();

        const priceInput = getInputByLabel("Price");

        if (priceInput) {
            await humanType(
                priceInput,
                String(auto.price)
            );
        }

        await randomDelay();

        const descInput = getInputByLabel("Description");

        if (descInput) {
            await humanType(
                descInput,
                auto.description
            );
        }

        await randomDelay();

        const locationInput = getInputByLabel("Location");

        if (locationInput) {
            await humanType(
                locationInput,
                auto.location
            );
        }

        await randomDelay();

        await uploadImages(auto.images);

        console.log("Marketplace form completed");

        alert(
            "Review the listing before submitting."
        );

    } catch (err) {

        console.error(err);

        alert(
            "Automation failed: " + err.message
        );
    }
});