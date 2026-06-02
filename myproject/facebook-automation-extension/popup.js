const $ = (id) => document.getElementById(id);

function setStatus(message) {
  $("status").textContent = message;
}

function parseGroupUrls(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

async function loadSettings() {
  const settings = await chrome.storage.sync.get(["apiBaseUrl"]);
  if (settings.apiBaseUrl) {
    $("apiBaseUrl").value = settings.apiBaseUrl;
  }
}

async function saveSettings() {
  const apiBaseUrl = $("apiBaseUrl").value.trim();
  await chrome.storage.sync.set({ apiBaseUrl });
  setStatus("Settings saved.");
}

async function startAutomation() {
  const automobileId = Number($("automobileId").value);
  const mode = $("mode").value;
  const groupUrls = parseGroupUrls($("groupUrls").value);

  if (!automobileId) {
    setStatus("Automobile ID is required.");
    return;
  }

  setStatus("Running automation...");

  const result = await chrome.runtime.sendMessage({
    type: "START_AUTOMATION",
    payload: { automobileId, mode, groupUrls },
  });

  if (!result) {
    setStatus("No response from background worker.");
    return;
  }

  if (result.ok) {
    setStatus(`Completed (${mode}).\n${JSON.stringify(result, null, 2)}`);
  } else {
    setStatus(`Failed (${mode}).\n${result.error || "Unknown error"}`);
  }
}

$("saveSettings").addEventListener("click", saveSettings);
$("startAutomation").addEventListener("click", () => {
  startAutomation().catch((err) => setStatus(`Error: ${String(err?.message || err)}`));
});

loadSettings().catch(() => setStatus("Could not load settings."));
