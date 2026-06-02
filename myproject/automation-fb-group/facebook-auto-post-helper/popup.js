const API_BASE =
    "http://localhost:8000/api/automobile";

let automobileData = null;

document
.getElementById("addGroupBtn")
.addEventListener("click", addGroupField);

document
.getElementById("fetchBtn")
.addEventListener("click", fetchVehicle);

document
.getElementById("copyBtn")
.addEventListener("click", copyContent);

document
.getElementById("openBtn")
.addEventListener("click", openGroups);

function addGroupField() {

    const input =
        document.createElement("input");

    input.type = "url";

    input.className = "group-url";

    input.placeholder =
      "https://facebook.com/groups/...";

    document
      .getElementById("groupsContainer")
      .appendChild(input);
}

async function fetchVehicle() {

    const id =
      document.getElementById("automobileId").value;

    const response =
      await fetch(
        `${API_BASE}/${id}/automation-data/`
      );

    const data =
      await response.json();

    automobileData = data;

    renderPreview();
}

function renderPreview() {

    if (!automobileData)
        return;

    const auto =
        automobileData.automobile;

    const text = `
${auto.title}

Make: ${auto.make}
Model: ${auto.model}
Year: ${auto.year}

Price: ${auto.price}

${auto.description}

Images:
${auto.all_image_urls.join("\n")}
`;

    document
      .getElementById("preview")
      .textContent = text;
}

async function copyContent() {

    const preview =
      document.getElementById("preview")
      .textContent;

    await navigator.clipboard
      .writeText(preview);

    alert("Copied");
}

function openGroups() {

    const urls =
      [...document.querySelectorAll(".group-url")]
      .map(i => i.value.trim())
      .filter(Boolean);

    chrome.runtime.sendMessage({
      type: "OPEN_GROUPS",
      urls
    });
}