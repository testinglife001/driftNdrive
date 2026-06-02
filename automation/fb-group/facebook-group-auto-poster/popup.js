

/**
 * popup.js
 * Handles popup UI interactions and Django API calls.
 */

let fetchedAutomobile = null;

const groupContainer = document.getElementById("groupContainer");
const addGroupBtn = document.getElementById("addGroupBtn");
const fetchBtn = document.getElementById("fetchBtn");
const postBtn = document.getElementById("postBtn");

addGroupBtn.addEventListener("click", () => {

    const row = document.createElement("div");

    row.className = "group-input-row";

    row.innerHTML = `
        <input
            type="text"
            class="group-url"
            placeholder="Facebook Group URL"
        >
    `;

    groupContainer.appendChild(row);
});

fetchBtn.addEventListener("click", async () => {

    const automobileId = document.getElementById("automobileId").value;

    try {

        const response = await fetch(
            `http://localhost:8000/api/automobiles/${automobileId}/`
        );

        const data = await response.json();

        fetchedAutomobile = data;

        displayAutomobile(data);

        setStatus("Automobile fetched successfully.");

    } catch (error) {

        console.error(error);

        setStatus("Failed to fetch automobile.");
    }
});

postBtn.addEventListener("click", async () => {

    if (!fetchedAutomobile) {

        setStatus("Please fetch automobile first.");

        return;
    }

    const groupUrls = Array.from(
        document.querySelectorAll(".group-url")
    )
    .map(input => input.value.trim())
    .filter(Boolean);

    if (groupUrls.length === 0) {

        setStatus("Please enter at least one group URL.");

        return;
    }

    chrome.runtime.sendMessage({
        action: "openGroupTabs",
        groups: groupUrls,
        automobile: fetchedAutomobile
    });

    setStatus("Posting started...");
});

function displayAutomobile(data) {

    const preview = document.getElementById("automobilePreview");

    preview.innerHTML = `
        <h4>${data.title}</h4>
        <p>${data.description}</p>
        <p><strong>Price:</strong> ${data.price}</p>
    `;
}

function setStatus(message) {

    document.getElementById("status").innerText = message;
}
