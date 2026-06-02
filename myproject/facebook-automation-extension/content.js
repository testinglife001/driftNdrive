const SelectorCache = {
  map: new Map(),
  get(key) {
    return this.map.get(key);
  },
  set(key, value) {
    this.map.set(key, value);
  },
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function triggerInputEvents(el) {
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  el.dispatchEvent(new Event("blur", { bubbles: true }));
}

function setInputValue(el, value) {
  if (!el) return false;
  const nativeSetter = Object.getOwnPropertyDescriptor(el.__proto__, "value")?.set;
  if (nativeSetter) nativeSetter.call(el, value ?? "");
  else el.value = value ?? "";
  triggerInputEvents(el);
  return true;
}

function queryWithFallback(cacheKey, selectors = []) {
  const cached = SelectorCache.get(cacheKey);
  if (cached) {
    const existing = document.querySelector(cached);
    if (existing) return existing;
  }

  for (const selector of selectors) {
    const found = document.querySelector(selector);
    if (found) {
      SelectorCache.set(cacheKey, selector);
      return found;
    }
  }
  return null;
}

async function waitForElement(selectors, timeoutMs = 12000) {
  const direct = selectors.map((s) => document.querySelector(s)).find(Boolean);
  if (direct) return direct;

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      observer.disconnect();
      reject(new Error(`Timeout waiting for selector: ${selectors.join(" | ")}`));
    }, timeoutMs);

    const observer = new MutationObserver(() => {
      const found = selectors.map((s) => document.querySelector(s)).find(Boolean);
      if (found) {
        clearTimeout(timer);
        observer.disconnect();
        resolve(found);
      }
    });

    observer.observe(document.documentElement, { childList: true, subtree: true });
  });
}

async function clickCreatePost() {
  const btnSelectors = [
    'div[role="button"][aria-label*="What\'s on your mind"]',
    'div[role="button"][aria-label*="Create public post"]',
    'div[role="button"][aria-label*="Write something"]',
  ];

  const button = await waitForElement(btnSelectors, 15000);
  button.click();
  return true;
}

async function injectPostMessage(message) {
  const editorSelectors = [
    'div[role="dialog"] div[role="textbox"]',
    'div[aria-label="Create a public post"] div[role="textbox"]',
    'div[contenteditable="true"][role="textbox"]',
  ];

  const editor = await waitForElement(editorSelectors, 15000);
  editor.focus();

  const text = message || "";
  document.execCommand("selectAll", false, null);
  document.execCommand("insertText", false, text);

  if ((editor.innerText || "").trim() !== text.trim()) {
    editor.textContent = text;
    editor.dispatchEvent(new InputEvent("input", { bubbles: true }));
  }

  return true;
}

async function injectImagesByUrl(imageUrls) {
  if (!Array.isArray(imageUrls) || imageUrls.length === 0) return { ok: true, uploaded: 0 };

  const addPhotoSelectors = [
    'div[role="button"][aria-label*="Photo/video"]',
    'div[role="button"][aria-label*="Add photos"]',
  ];

  const addPhotoButton = queryWithFallback("addPhotoButton", addPhotoSelectors);
  if (addPhotoButton) addPhotoButton.click();

  const fileInputSelectors = [
    'input[type="file"][accept*="image"]',
    'div[role="dialog"] input[type="file"]',
  ];

  const input = await waitForElement(fileInputSelectors, 10000);

  const files = [];
  for (const url of imageUrls) {
    try {
      const res = await fetch(url, { mode: "cors" });
      const blob = await res.blob();
      const ext = blob.type.includes("png") ? "png" : "jpg";
      files.push(new File([blob], `photo_${Date.now()}.${ext}`, { type: blob.type || "image/jpeg" }));
    } catch {
    }
  }

  if (!files.length) return { ok: false, uploaded: 0, error: "Image fetch failed" };

  const dt = new DataTransfer();
  files.forEach((f) => dt.items.add(f));
  input.files = dt.files;
  triggerInputEvents(input);

  await sleep(2500);
  return { ok: true, uploaded: files.length };
}

async function clickPublish() {
  const publishSelectors = [
    'div[role="dialog"] div[aria-label="Post"]',
    'div[role="dialog"] div[role="button"][aria-label="Post"]',
    'div[role="dialog"] div[role="button"][aria-label="Publish"]',
  ];

  const publishBtn = await waitForElement(publishSelectors, 12000);
  publishBtn.click();
  return true;
}

async function runGroupPostAutomation(payload) {
  const { message, photos = [], maxRetries = 3 } = payload;

  let lastError = "";
  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      await clickCreatePost();
      await sleep(1200);
      await injectPostMessage(message);
      await sleep(300);
      const imgResult = await injectImagesByUrl(photos);
      if (!imgResult.ok && photos.length) {
        throw new Error(imgResult.error || "Image upload stage failed");
      }
      await sleep(1000);
      await clickPublish();
      return {
        ok: true,
        attempt,
        message: "Group post submitted",
        uploadedImages: imgResult.uploaded,
      };
    } catch (err) {
      lastError = String(err?.message || err);
      await sleep(900);
    }
  }

  return { ok: false, error: lastError || "Unknown posting failure" };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "RUN_GROUP_POST_AUTOMATION") return;

  runGroupPostAutomation(message.payload)
    .then(sendResponse)
    .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));

  return true;
});

window.__FB_AUTOMATION_UTILS__ = {
  waitForElement,
  setInputValue,
  queryWithFallback,
  triggerInputEvents,
  sleep,
};
