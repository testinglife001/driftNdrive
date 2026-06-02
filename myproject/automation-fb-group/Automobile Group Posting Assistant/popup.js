const API_BASE =
"http://localhost:8000/api/automobiles";

let fetchedPayload = null;

document.addEventListener("DOMContentLoaded", () => {

    addGroupField();

    document
        .getElementById("addGroupBtn")
        .addEventListener("click", addGroupField);

    document
        .getElementById("fetchBtn")
        .addEventListener("click", fetchAutomobile);

    document
        .getElementById("copyBtn")
        .addEventListener("click", copyContent);

    document
        .getElementById("postBtn")
        .addEventListener("click", openGroups);
});

function addGroupField() {

    const div = document.createElement("div");

    div.className = "group-input";

    div.innerHTML = `
        <input
            type="text"
            class="group-url"
            placeholder="Facebook Group URL"
            style="width:100%;">
    `;

    document
        .getElementById("groupsContainer")
        .appendChild(div);
}

async function fetchAutomobile() {

    const id =
        document.getElementById("autoId").value;

    const res = await fetch(
        `${API_BASE}/${id}/automation-data/`
    );

    const data = await res.json();

    fetchedPayload = data;

    document.getElementById("preview").value =
        buildPostText(data);
}

function buildPostText(data) {

    const auto = data.automobile;

    return `
${auto.title}

Make: ${auto.make}
Model: ${auto.model}
Year: ${auto.year}

Price: ${auto.price}

${auto.description}

Images:
${auto.all_image_urls.join("\n")}
`;
}

async function copyContent() {

    const content =
        document.getElementById("preview").value;

    await navigator.clipboard.writeText(content);

    alert("Copied");
}

function openGroups() {

    if (!fetchedPayload) {
        alert("Fetch automobile first");
        return;
    }

    const groups = [
        ...document.querySelectorAll(".group-url")
    ]
        .map(x => x.value.trim())
        .filter(Boolean);

    chrome.runtime.sendMessage({
        action: "OPEN_GROUPS",
        groups,
        payload: fetchedPayload
    });
}