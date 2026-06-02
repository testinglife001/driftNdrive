function getUtils() {
  const utils = window.__FB_AUTOMATION_UTILS__;
  if (!utils) throw new Error("Base automation utilities not loaded");
  return utils;
}

function normalize(value) {
  return String(value ?? "").trim().toLowerCase();
}

async function waitForReadyState(timeoutMs = 18000) {
  const { waitForElement } = getUtils();
  await waitForElement([
    'form[method="post"]',
    'div[role="main"]',
    'div[aria-label*="Marketplace"]',
  ], timeoutMs);
}

function findLabeledInput(labelCandidates = [], inputSelectors = []) {
  const { queryWithFallback } = getUtils();

  const bySelector = queryWithFallback(`selector-${labelCandidates[0] || "generic"}`, inputSelectors);
  if (bySelector) return bySelector;

  const labels = Array.from(document.querySelectorAll("label, span, div"));
  for (const node of labels) {
    const text = normalize(node.textContent);
    if (!text) continue;
    if (labelCandidates.some((c) => text.includes(normalize(c)))) {
      const container = node.closest("div") || node.parentElement;
      if (!container) continue;
      const input = container.querySelector('input, textarea, [contenteditable="true"], [role="combobox"]');
      if (input) return input;
    }
  }
  return null;
}

async function setField(labelCandidates, value, selectors = []) {
  const { setInputValue, triggerInputEvents } = getUtils();
  if (value === null || value === undefined || value === "") return false;

  const el = findLabeledInput(labelCandidates, selectors);
  if (!el) return false;

  if (el.getAttribute("contenteditable") === "true") {
    el.focus();
    document.execCommand("selectAll", false, null);
    document.execCommand("insertText", false, String(value));
    el.dispatchEvent(new InputEvent("input", { bubbles: true }));
    return true;
  }

  if (el.getAttribute("role") === "combobox") {
    el.click();
    const inputInside = el.querySelector("input") || document.querySelector('input[aria-autocomplete="list"]');
    if (inputInside) {
      setInputValue(inputInside, String(value));
      inputInside.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      return true;
    }
  }

  const ok = setInputValue(el, String(value));
  triggerInputEvents(el);
  return ok;
}

async function selectVehicleType(value) {
  const { waitForElement } = getUtils();
  if (!value) return false;

  const selector = await waitForElement([
    'div[role="combobox"][aria-label*="Vehicle type"]',
    'div[role="combobox"][aria-label*="Category"]',
  ], 10000).catch(() => null);

  if (!selector) return false;

  selector.click();
  await new Promise((r) => setTimeout(r, 250));

  const options = Array.from(document.querySelectorAll('div[role="option"], li[role="option"]'));
  const matched = options.find((o) => normalize(o.textContent).includes(normalize(value)));
  if (matched) {
    matched.click();
    return true;
  }
  return false;
}

async function fillMarketplaceForm(vehicleData) {
  const { sleep } = getUtils();

  await waitForReadyState();

  const results = [];

  results.push({ field: "vehicle_type", ok: await selectVehicleType(vehicleData.vehicle_type) });
  results.push({ field: "location", ok: await setField(["location"], vehicleData.location, ['input[aria-label*="Location"]']) });
  results.push({ field: "year", ok: await setField(["year"], vehicleData.year, ['input[aria-label*="Year"]']) });
  results.push({ field: "make", ok: await setField(["make"], vehicleData.make, ['input[aria-label*="Make"]']) });
  results.push({ field: "model", ok: await setField(["model"], vehicleData.model, ['input[aria-label*="Model"]']) });
  results.push({ field: "price", ok: await setField(["price"], vehicleData.price, ['input[aria-label*="Price"]']) });
  results.push({ field: "description", ok: await setField(["description"], vehicleData.description, ['textarea[aria-label*="Description"]']) });

  await sleep(500);

  const successCount = results.filter((r) => r.ok).length;
  return {
    ok: successCount >= 6,
    fields: results,
    message: `Filled ${successCount}/${results.length} fields`,
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "RUN_MARKETPLACE_AUTOMATION") return;

  fillMarketplaceForm(message.payload.vehicleData)
    .then(sendResponse)
    .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));

  return true;
});
