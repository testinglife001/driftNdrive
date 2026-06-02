// content.js — runs on facebook.com/marketplace/create

// React-aware field setter — triggers onChange correctly
function setReactField(el, value) {
  const nativeInput = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype, 'value'
  );
  nativeInput.set.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

// Wait for a selector to appear (FB loads lazily)
function waitFor(selector, timeout = 10000) {
  return new Promise((resolve, reject) => {
    const el = document.querySelector(selector);
    if (el) return resolve(el);
    const obs = new MutationObserver(() => {
      const found = document.querySelector(selector);
      if (found) { obs.disconnect(); resolve(found); }
    });
    obs.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => { obs.disconnect(); reject(); }, timeout);
  });
}

// Fetch Cloudinary image → Blob → inject as FileList
async function injectImages(imageUrls) {
  const fileInput = await waitFor('input[type="file"]');
  const files = await Promise.all(
    imageUrls.map(async (url) => {
      const r = await fetch(url);
      const blob = await r.blob();
      const name = url.split('/').pop().split('?')[0] + '.jpg';
      return new File([blob], name, { type: blob.type });
    })
  );
  const dt = new DataTransfer();
  files.forEach(f => dt.items.add(f));
  fileInput.files = dt.files;
  fileInput.dispatchEvent(new Event('change', { bubbles: true }));
}

// Main form-filling orchestrator
async function fillForm(listing) {
  const delay = ms => new Promise(r => setTimeout(r, ms));

  // Title
  const titleEl = await waitFor('input[placeholder*="title" i], input[name="title"]');
  setReactField(titleEl, listing.title); await delay(400);

  // Price
  const priceEl = await waitFor('input[placeholder*="price" i]');
  setReactField(priceEl, String(listing.price)); await delay(400);

  // Category — click dropdown then select option
  const catBtn = await waitFor('[aria-label*="category" i]');
  catBtn.click(); await delay(600);
  const vehicleOpt = [...document.querySelectorAll('[role="option"]')]
    .find(el => el.textContent.includes('Vehicle'));
  vehicleOpt?.click(); await delay(400);

  // Location
  const locEl = await waitFor('input[placeholder*="location" i]');
  setReactField(locEl, listing.location || "Dhaka, Bangladesh");
  await delay(800);
  const firstSugg = await waitFor('[role="listbox"] [role="option"]');
  firstSugg?.click(); await delay(400);

  // Description
  const descEl = await waitFor('textarea[placeholder*="description" i]');
  setReactField(descEl, listing.description); await delay(400);

  // Vehicle-specific fields (Year, Make, Model, Mileage)
  for (const [label, value] of [
    ['Year', listing.year], ['Make', listing.make],
    ['Model', listing.model], ['Mileage', listing.mileage]
  ]) {
    const el = [...document.querySelectorAll('input')]
      .find(i => i.getAttribute('aria-label')?.includes(label));
    if (el) { setReactField(el, String(value)); await delay(300); }
  }

  // Images
  if (listing.images?.length) {
    await injectImages(listing.images); await delay(1500);
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === "FILL_FORM") fillForm(msg.listing);
});