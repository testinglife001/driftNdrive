// popup.js
const API_BASE_URL = "https://YOUR_WEBSITE_DOMAIN/api/automobiles/";

let fetchedAutomobile = null;

document.getElementById("addGroupBtn").addEventListener("click", () => {

    const container = document.getElementById("groupContainer");

    const wrapper = document.createElement("div");

    wrapper.className = "group-input-wrapper";

    wrapper.innerHTML = `
        <input
            type="text"
            class="group-url"
            placeholder="Facebook Group URL"
        >
    `;

    container.appendChild(wrapper);
});

document.getElementById("fetchBtn").addEventListener("click", async () => {

    const id = document.getElementById("automobileId").value;

    if (!id) {
        log("Please enter automobile ID");
        return;
    }

    try {

        const response = await fetch(`${API_BASE_URL}${id}/`);

        const data = await response.json();

        fetchedAutomobile = data;

        renderPreview(data);

        log("Automobile fetched successfully");

    } catch (error) {

        console.error(error);

        log("Failed to fetch automobile");
    }
});

document.getElementById("postBtn").addEventListener("click", async () => {

    if (!fetchedAutomobile) {
        log("Fetch automobile first");
        return;
    }

    const groupInputs = document.querySelectorAll(".group-url");

    const groups = [];

    groupInputs.forEach(input => {

        if (input.value.trim()) {
            groups.push(input.value.trim());
        }
    });

    if (!groups.length) {
        log("Please add at least one group");
        return;
    }

    chrome.runtime.sendMessage({
        type: "OPEN_GROUP_TABS",
        groups,
        automobile: fetchedAutomobile
    });

    log("Started posting process");
});

function renderPreview(data) {

    const preview = document.getElementById("automobilePreview");

    preview.innerHTML = `
        <h3>${data.title}</h3>
        <p>${data.price}</p>
        <p>${data.description}</p>
    `;
}

function log(message) {

    const logs = document.getElementById("logs");

    const div = document.createElement("div");

    div.innerText = `[${new Date().toLocaleTimeString()}] ${message}`;

    logs.prepend(div);
}
