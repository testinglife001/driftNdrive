// extension/content.js v26.0
// FIXES v23:
//   1. Full KeyboardEvent simulation (keydown→keypress→beforeinput→input→keyup)
//      per character so Lexical's internal state tree actually updates.
//   2. Native InputEvent with inputType="insertText" and data payload.
//   3. Image upload via hidden file input (photo/video trigger → file input dispatch).
//   4. Slower, human-like base delay (30–60 ms) to let React/Lexical reconcile.
//   5. executeUnlock now fires the full event chain so the Post button unlocks.

{
const VERSION = "v26.0";



const STATE = {
  IDLE: "IDLE",
  WAITING_FOR_FEED: "WAITING_FOR_FEED",
  OPENING_MODAL: "OPENING_MODAL",
  PASTING_CAPTION: "PASTING_CAPTION",
  UPLOADING_PHOTO: "UPLOADING_PHOTO",
  UNLOCKING_POST: "UNLOCKING_POST",
  HUMAN_REVIEW: "HUMAN_REVIEW",
  CLICKING_POST: "CLICKING_POST",
  COMPLETED: "COMPLETED",
};

class FacebookGroupPoster {
  constructor() {
    this.version = VERSION;
    this.overlay = null;
    this.isRunning = false;
    this.isBusy = false;
    this.hasCompleted = false;
    this.currentState = STATE.IDLE;
    this.watchTimer = null;
    this.observer = null;
    this.sessionKey = null;
    this.lastStatus = "";
    this.lastClickTime = null;
    this.reviewStartTime = null;
    this.reviewDuration = null;
    this.clickRetryCount = 0;
    this.clickRetryMax = 20;
    this.captionRepairCount = 0;
    this.captionRepairMax = 3;
    this.expectedPostText = "";
    this.expectedPostUrls = [];
    this.hasClickedPost = false;
    this.completionSent = false;
    this.groupPostKey = "";
    this.imageUrls = [];
    this.imageUrlPreviewConfirmed = false;
    this.imageAttachmentConfirmed = false;
    this.previewMode = "";
    this.previewBaselineImageCount = 0;
    this.previewRetryMax = 10;
    this.previewUrlUsed = "";
    this.captionInserted = false;
    this.urlPreviewEverSeen = false;
    this.lastPreviewSeenAt = 0;
    this.uploadPreviewBaselineCount = 0;
    this.initOverlay();
  }

  initOverlay() {
    if (document.getElementById("blast-status-overlay")) {
      this.overlay = document.getElementById("blast-status-overlay");
      return;
    }
    this.overlay = document.createElement("div");
    this.overlay.id = "blast-status-overlay";
    this.overlay.style.cssText = `
      position: fixed; top: 20px; right: 20px; z-index: 9999999;
      background: #111; color: #0f0; padding: 15px 20px;
      border: 2px solid #0f0; font-family: 'Courier New', monospace;
      font-size: 14px; border-radius: 8px; font-weight: bold;
      pointer-events: none; box-shadow: 0 0 20px rgba(0,255,0,0.3);
      min-width: 320px;
    `;
    this.overlay.innerHTML = "SYSTEM: INITIALIZING...";
    document.documentElement.appendChild(this.overlay);
  }

  updateStatus(msg, isError = false) {
    if (!this.overlay || this.lastStatus === msg) return;
    this.lastStatus = msg;
    this.overlay.innerHTML = `
      <div style="font-size:10px;color:#888;margin-bottom:5px;">FB BLAST PRO ${VERSION}</div>
      <div>STATE: ${this.currentState}</div>
      <div style="color:${isError ? "#f44" : "#0f0"};margin-top:5px;">> ${msg}</div>
    `;
    this.overlay.style.borderColor = isError ? "#f44" : "#0f0";
    console.log(`[Blast ${VERSION}] ${this.currentState} -> ${msg}`);
  }

  sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  normalizeText(val) {
    return (val || "").replace(/\s+/g, " ").trim().toLowerCase();
  }

  getCurrentGroupKey() {
    try {
      const url = new URL(window.location.href);
      const match = url.pathname.match(/\/groups\/([^/?#]+)/i);
      if (match?.[1]) return `group:${match[1].toLowerCase()}`;
      return `${url.origin}${url.pathname}`.replace(/\/+$/, "").toLowerCase();
    } catch (_) {
      return window.location.href.split(/[?#]/)[0].replace(/\/+$/, "").toLowerCase();
    }
  }

  buildPostOnceKey(sessionId) {
    return `fb-blast-posted:${sessionId || "session"}:${this.getCurrentGroupKey()}`;
  }

  async hasAlreadyPostedThisGroup(sessionId) {
    this.groupPostKey = this.buildPostOnceKey(sessionId);
    if (sessionStorage.getItem(this.groupPostKey) === "done") return true;
    try {
      const stored = await chrome.storage.local.get([this.groupPostKey]);
      return stored?.[this.groupPostKey] === true;
    } catch (_) {
      return false;
    }
  }

  async markThisGroupPosted() {
    if (!this.groupPostKey) return;
    sessionStorage.setItem(this.groupPostKey, "done");
    try {
      await chrome.storage.local.set({ [this.groupPostKey]: true });
    } catch (_) {}
  }

  async isActiveBlastTab() {
    try {
      const res = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: "IS_ACTIVE_BLAST_TAB" }, resolve);
      });
      return res?.allowed !== false;
    } catch (_) {
      return false;
    }
  }

  normalizeForCompare(val) {
    return (val || "")
      .replace(/\u200B/g, "")
      .replace(/\r/g, "")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  isVisible(el) {
    if (!el) return false;
    const s = window.getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0;
  }

  simulateTabActive() {
    try {
      Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
      Object.defineProperty(document, "hidden", { value: false, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    } catch (_) {}
    try {
      window.dispatchEvent(new Event("focus"));
      document.dispatchEvent(new Event("focus"));
    } catch (_) {}
  }

  reactClick(el) {
    if (!el) return;
    let target = el;
    const innerSpan = el.querySelector("span[dir]") || el.querySelector("span");
    if (innerSpan && this.isVisible(innerSpan)) target = innerSpan;

    target.scrollIntoView({ block: "center", behavior: "instant" });
    const rect = target.getBoundingClientRect();
    const cx = Math.round(rect.left + rect.width / 2);
    const cy = Math.round(rect.top + rect.height / 2);

    const props = {
      bubbles: true, cancelable: true, composed: true, view: window,
      detail: 1, buttons: 1, clientX: cx, clientY: cy,
      screenX: cx + window.screenX, screenY: cy + window.screenY,
    };

    ["pointerover", "mouseover", "pointermove", "mousemove", "pointerdown",
     "mousedown", "pointerup", "mouseup", "click"].forEach((type) => {
      const Cls = type.startsWith("pointer") ? PointerEvent : MouseEvent;
      target.dispatchEvent(new Cls(type, props));
    });

    if (typeof el.click === "function") el.click();
    this._fireReactFiber(el);
    this._fireReactFiber(target);
  }

  _fireReactFiber(el) {
    try {
      const fiberKey = Object.keys(el).find(k =>
        k.startsWith("__reactFiber") || k.startsWith("__reactInternalInstance")
      );
      if (!fiberKey) return;
      let fiber = el[fiberKey];
      while (fiber) {
        const p = fiber.memoizedProps || fiber.pendingProps;
        if (p && typeof p.onClick === "function") {
          p.onClick({ type: "click", bubbles: true,
            preventDefault: () => {}, stopPropagation: () => {},
            nativeEvent: { type: "click" } });
          return;
        }
        fiber = fiber.return;
      }
    } catch (_) {}
  }

  getPostDialog() {
    const dialogs = Array.from(document.querySelectorAll('div[role="dialog"]'));
    return dialogs.find((d) => {
      if (!this.isVisible(d)) return false;
      const text = this.normalizeText(d.innerText || d.textContent);
      return (text.includes("create post") || text.includes("write something") ||
              text.includes("public post") || text.includes("পোস্ট") ||
              text.includes("কিছু লিখুন")) && !text.includes("comment") && !text.includes("reply");
    }) || null;
  }

  findTextbox(root) {
    const selectors = [
      'div[contenteditable="true"][data-lexical-editor="true"]',
      'div[role="textbox"][contenteditable="true"]',
      'div[aria-label*="Write something"][contenteditable="true"]',
      'div[aria-label*="Create a public post"][contenteditable="true"]',
      'div[aria-label*="কিছু লিখুন"][contenteditable="true"]',
    ];
    for (const s of selectors) {
      const box = root.querySelector(s);
      if (box && this.isVisible(box)) return box;
    }
    for (const el of root.querySelectorAll('div[contenteditable="true"]')) {
      if (this.isVisible(el) && !el.closest('[aria-label*="comment"]')) return el;
    }
    return null;
  }

  findTrigger() {
    const triggerTexts = ["write something", "create a public post", "tell members something", "কিছু লিখুন", "পাবলিক পোস্ট"];
    const btns = Array.from(document.querySelectorAll('div[role="button"], button'));
    for (const t of triggerTexts) {
      const found = btns.find((n) => {
        if (n.closest('[role="dialog"]')) return false;
        if (!this.isVisible(n)) return false;
        const txt = this.normalizeText(n.innerText || n.textContent || n.getAttribute("aria-label"));
        return txt.includes(t) && txt.length < 80;
      });
      if (found) return found;
    }
    return null;
  }

  // ═══════════════════════════════════════════════════════════════
  // LEXICAL-COMPATIBLE TYPING
  // ═══════════════════════════════════════════════════════════════

 
  _fireCharEvents(target, char) {
    const code = char === " " ? "Space" : char === "\n" ? "Enter" : `Key${char.toUpperCase()}`;
    const keyCode = char === "\n" ? 13 : char === " " ? 32 : char.toUpperCase().charCodeAt(0);

    const down = new KeyboardEvent("keydown", {
      bubbles: true, cancelable: true, composed: true,
      key: char, code, keyCode, which: keyCode, charCode: 0,
    });
    target.dispatchEvent(down);

    const press = new KeyboardEvent("keypress", {
      bubbles: true, cancelable: true, composed: true,
      key: char, code, keyCode, which: keyCode, charCode: char.charCodeAt(0),
    });
    target.dispatchEvent(press);

    const beforeInput = new InputEvent("beforeinput", {
      bubbles: true, cancelable: true, composed: true,
      inputType: "insertText", data: char,
    });
    target.dispatchEvent(beforeInput);

    // Actually insert the character into the DOM so it appears
    if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") {
      const start = target.selectionStart ?? target.value.length;
      const end = target.selectionEnd ?? target.value.length;
      target.value = target.value.slice(0, start) + char + target.value.slice(end);
      target.selectionStart = target.selectionEnd = start + 1;
    } else {
      document.execCommand("insertText", false, char);
    }

    const input = new InputEvent("input", {
      bubbles: true, cancelable: true, composed: true,
      inputType: "insertText", data: char,
    });
    target.dispatchEvent(input);

    const up = new KeyboardEvent("keyup", {
      bubbles: true, cancelable: true, composed: true,
      key: char, code, keyCode, which: keyCode, charCode: 0,
    });
    target.dispatchEvent(up);
  }

  getComposerText(box) {
    if (!box) return "";
    return this.normalizeForCompare(box.innerText || box.textContent || "");
  }

  async pasteWholeText(box, text) {
    box.focus();
    await this.sleep(120);
    try {
      document.execCommand("insertText", false, text);
    } catch (_) {}
    box.dispatchEvent(new InputEvent("beforeinput", {
      bubbles: true, cancelable: true, composed: true, inputType: "insertFromPaste", data: text
    }));
    box.dispatchEvent(new InputEvent("input", {
      bubbles: true, cancelable: true, composed: true, inputType: "insertFromPaste", data: text
    }));
    await this.sleep(350);
  }
  

  /*
  async executePaste(box, text) {
    this.reactClick(box);
    await this.sleep(500);
    box.focus();
    await this.sleep(400);

    // Select all + delete with events
    box.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "a", code: "KeyA", ctrlKey: true })
    );
    document.execCommand("selectAll", false, null);
    box.dispatchEvent(
      new KeyboardEvent("keyup", { bubbles: true, key: "a", code: "KeyA", ctrlKey: true })
    );
    await this.sleep(100);

    const delDown = new KeyboardEvent("keydown", {
      bubbles: true,
      key: "Backspace",
      code: "Backspace",
      keyCode: 8,
    });
    box.dispatchEvent(delDown);
    document.execCommand("delete", false, null);
    box.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        composed: true,
        inputType: "deleteContentBackward",
      })
    );
    box.dispatchEvent(
      new KeyboardEvent("keyup", {
        bubbles: true,
        key: "Backspace",
        code: "Backspace",
        keyCode: 8,
      })
    );
    await this.sleep(200);

    const expected = this.normalizeForCompare(text);

    this.updateStatus("Typing content...");
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      this._fireCharEvents(box, char);

      const baseDelay = char === " " || char === "\n" ? 55 : 30;
      await this.sleep(baseDelay + Math.floor(Math.random() * 25));

      if (i % 80 === 0 && i > 0) {
        this.updateStatus(`Typing content (${Math.round((i / text.length) * 100)}%)...`);
      }
    }
    await this.sleep(700);

    let typed = this.getComposerText(box);
    let ok = typed.includes(expected) || expected.includes(typed);
    if (ok && typed.length >= Math.max(20, expected.length - 10)) return;

    this.updateStatus("Fixing truncated text...");
    document.execCommand("selectAll", false, null);
    document.execCommand("delete", false, null);
    box.dispatchEvent(new InputEvent("input", {
      bubbles: true, composed: true, inputType: "deleteContentBackward"
    }));
    await this.sleep(250);
    await this.pasteWholeText(box, text);

    typed = this.getComposerText(box);
    ok = typed.includes(expected) || expected.includes(typed);
    if (ok && typed.length >= Math.max(20, expected.length - 10)) return;

    this.updateStatus("Applying chunked fallback...");
    document.execCommand("selectAll", false, null);
    document.execCommand("delete", false, null);
    box.dispatchEvent(new InputEvent("input", {
      bubbles: true, composed: true, inputType: "deleteContentBackward"
    }));
    await this.sleep(250);
    const chunks = text.match(/[\s\S]{1,180}/g) || [text];
    for (const chunk of chunks) {
      await this.pasteWholeText(box, chunk);
      await this.sleep(80);
    }

    typed = this.getComposerText(box);
    if (!(typed.includes(expected) || expected.includes(typed))) {
      console.warn(`[Blast ${VERSION}] Caption mismatch after retries. typed=${typed.length}, expected=${expected.length}`);
    }
  }
  */
  
  
  // REPLACE the entire for-loop block in executePaste with this:
  async executePaste(box, text) {
    if (!box || !document.contains(box)) return;
    const value = String(text || "");
    this.reactClick(box);
    await this.sleep(400);
    box.focus();
    await this.sleep(300);

    await this.clearComposer(box);
    box.focus();
    this.placeCaretAtEnd(box);

    // Direct insert avoids duplicate async paste handling by Facebook/Lexical.
    document.execCommand("insertText", false, value);
    box.dispatchEvent(new InputEvent("input", {
      bubbles: true, composed: true, inputType: "insertText", data: value
    }));
    box.dispatchEvent(new Event("change", { bubbles: true }));
    await this.sleep(400);

    const typed = this.getComposerText(box);
    const expected = this.normalizeForCompare(value);
    if (typed.includes(expected) || this.wordCoverage(typed, expected) >= 0.75) return;

    await this.clearComposer(box);
    box.focus();
    this.placeCaretAtEnd(box);
    const chunks = value.match(/[\s\S]{1,200}/g) || [value];
    for (const chunk of chunks) {
      document.execCommand("insertText", false, chunk);
      box.dispatchEvent(new InputEvent("input", {
        bubbles: true, composed: true, inputType: "insertText", data: chunk
      }));
      await this.sleep(60);
    }
    box.dispatchEvent(new Event("change", { bubbles: true }));
  }

  placeCaretAtEnd(el) {
    try {
      if (!el || !document.contains(el)) return false;
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const selection = window.getSelection();
      if (!selection) return false;
      selection.removeAllRanges();
      selection.addRange(range);
      return true;
    } catch (_) {
      return false;
    }
  }

  async appendTextToComposer(box, text) {
    if (!box || !text) return;
    if (!document.contains(box)) return;
    this.reactClick(box);
    await this.sleep(150);
    box.focus();
    this.placeCaretAtEnd(box);
    box.dispatchEvent(new InputEvent("beforeinput", {
      bubbles: true, cancelable: true, composed: true, inputType: "insertFromPaste", data: text
    }));
    document.execCommand("insertText", false, text);
    box.dispatchEvent(new InputEvent("input", {
      bubbles: true, cancelable: true, composed: true, inputType: "insertFromPaste", data: text
    }));
    await this.sleep(350);
  }

  async appendPlainTextToComposer(box, text) {
    const value = String(text || "");
    if (!box || !value || !document.contains(box)) return;
    this.reactClick(box);
    await this.sleep(80);
    box.focus();
    this.placeCaretAtEnd(box);
    document.execCommand("insertText", false, value);
    box.dispatchEvent(new InputEvent("input", {
      bubbles: true,
      cancelable: true,
      composed: true,
      inputType: "insertText",
      data: value,
    }));
    box.dispatchEvent(new Event("change", { bubbles: true }));
    await this.sleep(180);
  }

  async clearComposer(box) {
    if (!box || !document.contains(box)) return;
    this.reactClick(box);
    await this.sleep(150);
    box.focus();

    box.dispatchEvent(new KeyboardEvent("keydown", {
      bubbles: true, cancelable: true, composed: true, key: "a", code: "KeyA", ctrlKey: true
    }));
    document.execCommand("selectAll", false, null);
    box.dispatchEvent(new KeyboardEvent("keyup", {
      bubbles: true, cancelable: true, composed: true, key: "a", code: "KeyA", ctrlKey: true
    }));
    await this.sleep(80);

    box.dispatchEvent(new KeyboardEvent("keydown", {
      bubbles: true, cancelable: true, composed: true, key: "Backspace", code: "Backspace", keyCode: 8, which: 8
    }));
    document.execCommand("delete", false, null);
    box.dispatchEvent(new KeyboardEvent("keyup", {
      bubbles: true, cancelable: true, composed: true, key: "Backspace", code: "Backspace", keyCode: 8, which: 8
    }));
    box.dispatchEvent(new InputEvent("beforeinput", {
      bubbles: true, cancelable: true, composed: true, inputType: "deleteContentBackward"
    }));
    box.dispatchEvent(new InputEvent("input", {
      bubbles: true, cancelable: true, composed: true, inputType: "deleteContentBackward"
    }));
    await this.sleep(220);

    if (this.getComposerText(box)) {
      try {
        box.textContent = "";
        box.dispatchEvent(new InputEvent("input", {
          bubbles: true, cancelable: true, composed: true, inputType: "deleteContentBackward"
        }));
      } catch (_) {}
      await this.sleep(180);
    }
  }

  dispatchPasteEvent(target, text) {
    let clipboardData = null;
    try {
      clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", text);
      if (/^https?:\/\//i.test(text)) {
        clipboardData.setData("text/uri-list", text);
      }
    } catch (_) {}

    let pasteEvent;
    try {
      pasteEvent = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        composed: true,
        clipboardData,
      });
    } catch (_) {
      pasteEvent = new Event("paste", { bubbles: true, cancelable: true, composed: true });
    }

    if (clipboardData && !pasteEvent.clipboardData) {
      try {
        Object.defineProperty(pasteEvent, "clipboardData", { value: clipboardData });
      } catch (_) {}
    }
    return target.dispatchEvent(pasteEvent);
  }

  async pasteTextWithClipboardEvents(box, text, { clear = false } = {}) {
    const value = String(text || "");
    if (!box || !value) return;
    if (clear) {
      await this.clearComposer(box);
    } else {
      this.reactClick(box);
      await this.sleep(150);
      box.focus();
      this.placeCaretAtEnd(box);
    }

    this.dispatchPasteEvent(box, value);
    box.dispatchEvent(new InputEvent("beforeinput", {
      bubbles: true, cancelable: true, composed: true, inputType: "insertFromPaste", data: value
    }));
    await this.sleep(120);

    const beforeInsert = this.getComposerText(box);
    if (!beforeInsert.includes(this.normalizeForCompare(value))) {
      document.execCommand("insertText", false, value);
    }

    box.dispatchEvent(new InputEvent("input", {
      bubbles: true, cancelable: true, composed: true, inputType: "insertFromPaste", data: value
    }));
    box.dispatchEvent(new Event("change", { bubbles: true }));
    await this.sleep(350);
  }

  async writeClipboardText(text) {
    try {
      if (!navigator.clipboard?.writeText) return false;
      if (!await this.focusCurrentTabForClipboard()) return false;
      await navigator.clipboard.writeText(String(text || ""));
      return true;
    } catch (error) {
      if (!/document is not focused/i.test(error?.message || "")) {
        console.warn(`[Blast ${VERSION}] Clipboard write failed: ${error?.message || error}`);
      }
      return false;
    }
  }

  async focusCurrentTabForClipboard() {
    if (document.hasFocus()) return true;
    try {
      await new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: "FOCUS_THIS_TAB" }, resolve);
      });
    } catch (_) {}
    try { window.focus(); } catch (_) {}
    await this.sleep(350);
    return document.hasFocus();
  }

  async pasteTextLikeUser(box, text, { clear = false } = {}) {
    const value = String(text || "");
    if (!box || !value || !document.contains(box)) return false;
    if (clear) {
      await this.clearComposer(box);
    } else {
      this.reactClick(box);
      await this.sleep(150);
      box.focus();
      this.placeCaretAtEnd(box);
    }

    const expected = this.normalizeForCompare(value);
    const wroteClipboard = await this.writeClipboardText(value);
    if (wroteClipboard) {
      this.reactClick(box);
      box.focus();
      this.placeCaretAtEnd(box);
      try {
        document.execCommand("paste", false, null);
      } catch (_) {}
      await this.sleep(900);
      let actual = this.getComposerText(box);
      if (actual.includes(expected) || this.wordCoverage(actual, expected) >= 0.95) {
        box.dispatchEvent(new InputEvent("input", {
          bubbles: true, cancelable: true, composed: true, inputType: "insertFromPaste", data: value
        }));
        box.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      }

      // Some Facebook composer builds react to the paste shortcut event chain
      // only after the clipboard is populated by the extension.
      for (const type of ["keydown", "keypress", "keyup"]) {
        try {
          box.dispatchEvent(new KeyboardEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            key: "v",
            code: "KeyV",
            keyCode: 86,
            which: 86,
            ctrlKey: true,
          }));
        } catch (_) {}
      }
      await this.sleep(900);
      actual = this.getComposerText(box);
      if (actual.includes(expected) || this.wordCoverage(actual, expected) >= 0.95) return true;
    }

    await this.pasteTextWithClipboardEvents(box, value, { clear: false });
    await this.sleep(500);
    const actual = this.getComposerText(box);
    return actual.includes(expected) || this.wordCoverage(actual, expected) >= 0.95;
  }

  async pasteUrlForPreview(box, urlText) {
    await this.pasteTextLikeUser(box, urlText, { clear: true });
    // URL unfurlers often start after a boundary key/input event.
    await this.appendTextToComposer(box, " ");
    box.dispatchEvent(new KeyboardEvent("keyup", {
      bubbles: true, cancelable: true, composed: true, key: " ", code: "Space", keyCode: 32, which: 32
    }));
    await this.sleep(900);
  }

  findPhotoVideoButton(dialog) {
    const roots = [dialog, document].filter(Boolean);
    const terms = [
      "photo/video",
      "photos/videos",
      "photo or video",
      "add photo",
      "add photos",
      "add photos/videos",
      "add photos/video",
      "add to your post",
      "photo",
      "image",
      "ছবি",
      "ভিডিও",
    ];
    for (const root of roots) {
      const buttons = Array.from(root.querySelectorAll('[role="button"], button, [tabindex]'))
        .filter((btn) => this.isVisible(btn));
      const match = buttons.find((btn) => {
        const text = this.normalizeText([
          btn.innerText,
          btn.textContent,
          btn.getAttribute?.("aria-label"),
          btn.getAttribute?.("title"),
        ].filter(Boolean).join(" "));
        if (!text || text.includes("profile") || text.includes("comment")) return false;
        return terms.some((term) => text.includes(term));
      });
      if (match) return match;
    }
    return null;
  }

  findImageFileInput(dialog) {
    return this.getImageFileInputs(dialog)[0] || null;
  }

  getImageFileInputs(dialog) {
    const roots = [dialog, document].filter(Boolean);
    const seen = new Set();
    const found = [];
    for (const root of roots) {
      const inputs = Array.from(root.querySelectorAll('input[type="file"]'));
      for (const input of inputs) {
        if (seen.has(input) || input.disabled) continue;
        seen.add(input);
        const accept = String(input.getAttribute("accept") || "").toLowerCase();
        const looksImage = !accept
          || accept.includes("image")
          || accept.includes("jpeg")
          || accept.includes("jpg")
          || accept.includes("png")
          || accept.includes("webp")
          || accept.includes("video")
          || input.multiple;
        if (looksImage) found.push(input);
      }
    }
    return found.sort((a, b) => {
      const aAccept = String(a.getAttribute("accept") || "").toLowerCase();
      const bAccept = String(b.getAttribute("accept") || "").toLowerCase();
      const aScore = (a.multiple ? 4 : 0) + (aAccept.includes("image") ? 3 : 0) + (aAccept.includes("video") ? 1 : 0);
      const bScore = (b.multiple ? 4 : 0) + (bAccept.includes("image") ? 3 : 0) + (bAccept.includes("video") ? 1 : 0);
      return bScore - aScore;
    });
  }

  async fetchImageForUpload(url, apiBase) {
    const cleanUrl = String(url || "").trim();
    if (!cleanUrl) return null;

    const attempts = [
      `${apiBase}/api/automobile/proxy-image/?url=${encodeURIComponent(cleanUrl)}`,
      cleanUrl,
    ];

    for (const attemptUrl of attempts) {
      try {
        const response = await fetch(attemptUrl, { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.blob();
      } catch (_) {}
    }

    try {
      const res = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: "FETCH_IMAGE", url: cleanUrl }, resolve);
      });
      if (res?.ok && Array.isArray(res.buffer)) {
        return new Blob([new Uint8Array(res.buffer)], { type: res.contentType || "image/jpeg" });
      }
    } catch (_) {}

    return null;
  }

  normalizeImageUrls(urls) {
    return [...new Set((urls || [])
      .flatMap((u) => String(u || "").split(/(?=https?:\/\/)/i))
      .map((u) => String(u || "").trim().replace(/[)\].,;]+$/, ""))
      .filter((u) => /^https?:\/\//i.test(u)))];
  }

  isLikelyImageUrl(url) {
    const value = String(url || "").trim();
    return /res\.cloudinary\.com|\/image\/upload\/|\.(?:jpe?g|png|webp|gif)(?:[?#].*)?$/i.test(value);
  }

  normalizeCaptionForFacebook(text) {
    return String(text || "")
      .replace(/\u200B/g, "")
      .replace(/\r/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n[ \t]+/g, "\n")
      .replace(/[ \t]{2,}/g, " ")
      .replace(/#\s+([A-Za-z0-9_]+)/g, "#$1")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  buildImageUrlBlock(urls) {
    return this.normalizeImageUrls(urls).join("\n");
  }

  orderImageUrlsForPost(urls, preferredUrl = "") {
    const imageUrls = this.normalizeImageUrls(urls);
    if (!preferredUrl) return imageUrls;
    const preferred = String(preferredUrl || "").trim();
    return [
      ...imageUrls.filter((url) => url === preferred),
      ...imageUrls.filter((url) => url !== preferred),
    ];
  }

  stripImageUrlsFromCaption(caption, urls) {
    const imageUrls = this.normalizeImageUrls(urls);
    let text = String(caption || "");
    for (const url of imageUrls) {
      text = text.split(url).join("");
    }
    text = text.replace(/https?:\/\/[^\s]+/g, (match) => {
      return this.isLikelyImageUrl(match) ? "" : match;
    });
    return this.normalizeCaptionForFacebook(text
      .replace(/^\s*image urls?\s*:?\s*$/gim, "")
      .replace(/^\s*(images?|photos?)\s*:?\s*$/gim, "")
      .replace(/\n{3,}/g, "\n\n")
    );
  }

  buildCaptionWithImageUrls(caption, urls) {
    const imageUrls = this.normalizeImageUrls(urls);
    const cleanCaption = this.stripImageUrlsFromCaption(caption, imageUrls);
    const firstUrl = imageUrls[0] || "";
    // Keep one direct image URL alone first. Facebook group composer unfurls a
    // single standalone URL more reliably than a block of multiple URLs.
    return [firstUrl, cleanCaption]
      .filter(Boolean)
      .join("\n\n")
      .trim();
  }

  wordCoverage(actual, expected) {
    const actualText = this.normalizeText(actual);
    const words = this.normalizeText(expected)
      .split(/\s+/)
      .filter((word) => word.length >= 4 && !/^https?:\/\//i.test(word))
      .slice(0, 30);
    if (words.length === 0) return 1;
    const matched = words.filter((word) => actualText.includes(word)).length;
    return matched / words.length;
  }

  composerHasFinalPostText(box, expectedText, urls) {
    const actual = this.getComposerText(box);
    const imageUrls = this.normalizeImageUrls(urls);
    const finalText = this.buildCaptionWithImageUrls(expectedText, imageUrls);
    const cleanCaption = this.stripImageUrlsFromCaption(finalText, imageUrls);
    const cleanCaptionNorm = this.normalizeForCompare(cleanCaption);
    const actualNorm = this.normalizeForCompare(actual);
    const snippet = cleanCaptionNorm.slice(0, Math.min(80, cleanCaptionNorm.length));
    const captionOk = !cleanCaptionNorm
      || actualNorm.includes(cleanCaptionNorm)
      || (snippet.length >= 20 && actualNorm.includes(snippet))
      || this.wordCoverage(actualNorm, cleanCaptionNorm) >= 0.65;
    const previewOk = imageUrls.length > 0 && this.hasRequiredPreview(this.getPostDialog(), imageUrls);
    const urlsOk = imageUrls.length === 0 || actual.includes(imageUrls[0]) || previewOk;
    console.log(`[Blast ${VERSION}] Composer verification`, {
      caption_ok: captionOk,
      urls_ok: urlsOk,
      preview_ok: previewOk,
      actual_length: actual.length,
      expected_length: finalText.length,
      urls: imageUrls,
    });
    return captionOk && urlsOk;
  }

  async pasteFinalCaptionAfterPreview(box, caption, imageUrls, dialog) {
    const urls = this.normalizeImageUrls(imageUrls);
    const cleanCaption = this.stripImageUrlsFromCaption(caption, urls);

    this.updateStatus("Adding post content separately while keeping media preview...");
    let actual = this.getComposerText(box);
    if (urls.some((url) => actual.includes(url))) {
      this.updateStatus("Removing image URL text before caption insert...");
      await this.clearComposer(box);
      await this.sleep(300);
      await this.removeUnavailableContentPreviews(this.getPostDialog() || dialog);
      actual = this.getComposerText(box);
    }

    if (cleanCaption && this.wordCoverage(actual, cleanCaption) < 0.65) {
      await this.appendPlainTextToComposer(box, `\n\n${cleanCaption}`);
      this.captionInserted = true;
      await this.sleep(150);
    }

    actual = this.getComposerText(box);
    if (cleanCaption && this.wordCoverage(actual, cleanCaption) < 0.65) {
      this.updateStatus("Post content incomplete after preview-safe insert. Retrying content only...", true);
      await this.appendPlainTextToComposer(box, `\n\n${cleanCaption}`);
      this.captionInserted = true;
      await this.sleep(150);
    }

    const activeDialog = this.getPostDialog() || dialog;
    const previewStillVisible = await this.waitForMediaAttachmentReady(activeDialog, urls, 1200, 15000);
    if (!previewStillVisible) {
      this.updateStatus("Image media preview disappeared after adding content. Not posting.", true);
      return false;
    }

    const finalText = this.buildCaptionWithImageUrls(caption, urls);
    const actualAfter = this.getComposerText(box);
    const captionOnlyOk = !cleanCaption || this.wordCoverage(actualAfter, cleanCaption) >= 0.65;
    return captionOnlyOk || this.composerHasFinalPostText(box, finalText, urls);
  }

  countComposerImagePreviews(dialog) {
    if (!dialog) return 0;
    const imageCount = Array.from(dialog.querySelectorAll("img"))
      .filter((img) => {
        if (!this.isVisible(img)) return false;
        if (img.closest('[contenteditable="true"]')) return false;
        const rect = img.getBoundingClientRect();
        const alt = this.normalizeText(img.getAttribute("alt") || img.getAttribute("aria-label") || "");
        if (alt.includes("profile") || alt.includes("avatar") || alt.includes("emoji")) return false;
        return rect.width >= 60 && rect.height >= 45;
      })
      .length;
    const backgroundCount = Array.from(dialog.querySelectorAll('[style*="background-image"], [data-visualcompletion]'))
      .filter((el) => {
        if (!this.isVisible(el)) return false;
        if (el.closest('[contenteditable="true"]')) return false;
        const rect = el.getBoundingClientRect();
        const style = String(el.getAttribute("style") || "").toLowerCase();
        const label = this.normalizeText([
          el.getAttribute("aria-label"),
          el.getAttribute("alt"),
          el.textContent,
        ].filter(Boolean).join(" "));
        if (label.includes("profile") || label.includes("avatar") || label.includes("emoji")) return false;
        return rect.width >= 60 && rect.height >= 45 && (style.includes("background-image") || label.includes("photo") || label.includes("image"));
      })
      .length;
    return imageCount + backgroundCount;
  }

  hasImageUrlLinkPreview(dialog, urls, initialImageCount = 0) {
    if (!dialog) return false;
    const dialogText = this.normalizeText(dialog.innerText || dialog.textContent || "");
    const unavailableTerms = [
      "this content isn't available",
      "this content is not available",
      "not available at the moment",
      "content isn't available",
      "content is not available",
    ];
    if (unavailableTerms.some((term) => dialogText.includes(term))) {
      console.warn(`[Blast ${VERSION}] Facebook rendered an unavailable preview card.`);
      return false;
    }

    const domains = urls.map((url) => {
      try { return new URL(url).hostname.replace(/^www\./, ""); } catch (_) { return ""; }
    }).filter(Boolean);

    const linkedPreview = Array.from(dialog.querySelectorAll('a[href], [role="link"]'))
      .some((el) => {
        if (!this.isVisible(el)) return false;
        if (el.closest('[contenteditable="true"]')) return false;
        const haystack = `${el.getAttribute("href") || ""} ${el.innerText || el.textContent || ""}`.toLowerCase();
        return domains.some((domain) => haystack.includes(domain.toLowerCase()));
      });
    if (linkedPreview) return true;

    if (this.countComposerImagePreviews(dialog) > initialImageCount) return true;

    const previewSignals = ["cloudinary", "res.cloudinary.com", "image/upload", ".jpg", ".jpeg", ".png", ".webp"];
    return Array.from(dialog.querySelectorAll('a[href], [role="link"], img, [style*="background-image"], [data-visualcompletion]'))
      .some((el) => {
        if (!this.isVisible(el)) return false;
        if (el.closest('[contenteditable="true"]')) return false;
        const haystack = [
          el.getAttribute?.("href"),
          el.getAttribute?.("src"),
          el.getAttribute?.("aria-label"),
          el.getAttribute?.("alt"),
          el.getAttribute?.("style"),
          el.innerText,
          el.textContent,
        ].filter(Boolean).join(" ").toLowerCase();
        return previewSignals.some((signal) => haystack.includes(signal));
      });
  }

  hasRequiredPreview(dialog, urls) {
    const imageUrls = this.normalizeImageUrls(urls);
    if (imageUrls.length === 0) return true;
    const activeDialog = dialog || this.getPostDialog();
    const uploadBaseline = Number.isFinite(this.uploadPreviewBaselineCount)
      ? this.uploadPreviewBaselineCount
      : this.previewBaselineImageCount;
    const uploadedPhotoOk = this.imageAttachmentConfirmed
      && this.countComposerImagePreviews(activeDialog) > uploadBaseline;
    return uploadedPhotoOk;
  }

  hasMediaUploadInProgress(dialog) {
    const activeDialog = dialog || this.getPostDialog();
    if (!activeDialog) return false;
    const text = this.normalizeText(activeDialog.innerText || activeDialog.textContent || "");
    const uploadTerms = [
      "uploading",
      "processing",
      "প্রসেস",
      "আপলোড",
    ];
    if (uploadTerms.some((term) => text.includes(term))) return true;

    return Array.from(activeDialog.querySelectorAll('[role="progressbar"], [aria-busy="true"], [aria-valuenow], [data-visualcompletion="loading-state"]'))
      .some((el) => this.isVisible(el) && !el.closest('[contenteditable="true"]'));
  }

  getUnavailablePreviewTerms() {
    return [
      "this content isn't available",
      "this content is not available",
      "not available at the moment",
      "content isn't available",
      "content is not available",
      "owner only shared it with a small group",
      "changed who can see it",
      "it's been deleted",
      "it has been deleted",
    ];
  }

  hasUnavailableContentPreview(dialog) {
    const activeDialog = dialog || this.getPostDialog();
    if (!activeDialog) return false;
    const text = this.normalizeText(activeDialog.innerText || activeDialog.textContent || "");
    return this.getUnavailablePreviewTerms().some((term) => text.includes(term));
  }

  async removeUnavailableContentPreviews(dialog) {
    let activeDialog = this.getPostDialog() || dialog;
    if (!this.hasUnavailableContentPreview(activeDialog)) return true;

    this.updateStatus("Removing unavailable Facebook link preview card...", true);
    const terms = this.getUnavailablePreviewTerms();
    const offenders = Array.from(activeDialog.querySelectorAll("div, span, a"))
      .filter((el) => {
        if (!this.isVisible(el) || el.closest('[contenteditable="true"]')) return false;
        const text = this.normalizeText(el.innerText || el.textContent || "");
        return terms.some((term) => text.includes(term));
      });

    for (const offender of offenders.slice(0, 3)) {
      let card = offender;
      for (let depth = 0; depth < 6 && card?.parentElement && card.parentElement !== activeDialog; depth++) {
        const rect = card.getBoundingClientRect();
        const parentRect = card.parentElement.getBoundingClientRect();
        if (rect.width >= 180 && rect.height >= 60 && parentRect.width <= Math.max(rect.width + 180, activeDialog.getBoundingClientRect().width)) break;
        card = card.parentElement;
      }

      const buttonCandidates = Array.from((card || activeDialog).querySelectorAll('[role="button"], button, [aria-label], [tabindex]'))
        .filter((btn) => {
          if (!this.isVisible(btn)) return false;
          if (btn.closest('[contenteditable="true"]')) return false;
          const text = this.normalizeText([
            btn.innerText,
            btn.textContent,
            btn.getAttribute?.("aria-label"),
            btn.getAttribute?.("title"),
          ].filter(Boolean).join(" "));
          const rect = btn.getBoundingClientRect();
          const looksClose = /\b(close|remove|dismiss|delete|hide|clear|x)\b/.test(text)
            || text.includes("সরান")
            || text.includes("বন্ধ")
            || (rect.width <= 48 && rect.height <= 48);
          const dangerous = /\b(post|share|photo|video|tag|feeling|publish)\b/.test(text);
          return looksClose && !dangerous;
        });

      for (const btn of buttonCandidates.slice(0, 4)) {
        this.reactClick(btn);
        await this.sleep(700);
        activeDialog = this.getPostDialog() || activeDialog;
        if (!this.hasUnavailableContentPreview(activeDialog)) return true;
      }
    }

    activeDialog = this.getPostDialog() || activeDialog;
    return !this.hasUnavailableContentPreview(activeDialog);
  }

  async waitForMediaAttachmentReady(dialog, urls, stableMs = 2200, timeoutMs = 30000) {
    const imageUrls = this.normalizeImageUrls(urls);
    if (imageUrls.length === 0) return true;
    const started = Date.now();
    let stableStarted = 0;
    while (Date.now() - started < timeoutMs) {
      const activeDialog = this.getPostDialog() || dialog;
      const ready = this.hasRequiredPreview(activeDialog, imageUrls) && !this.hasMediaUploadInProgress(activeDialog);
      if (ready) {
        if (!stableStarted) stableStarted = Date.now();
        if (Date.now() - stableStarted >= stableMs) return true;
      } else {
        stableStarted = 0;
      }
      await this.sleep(300);
    }
    return false;
  }

  async ensureUploadedImagePreview(dialog, urls, reason = "url_preview_failed") {
    const imageUrls = this.normalizeImageUrls(urls);
    if (imageUrls.length === 0) return false;

    this.updateStatus("Attaching actual image media from URL...");
    this.appendPreviewLog("image_upload_fallback_start", {
      reason,
      urls: imageUrls,
    });

    const activeDialog = this.getPostDialog() || dialog;
    const beforeCount = this.countComposerImagePreviews(activeDialog);
    const uploaded = await this.uploadPhotos(activeDialog, imageUrls);
    const afterDialog = this.getPostDialog() || activeDialog;
    const afterCount = this.countComposerImagePreviews(afterDialog);
    const baselineCount = Math.min(this.previewBaselineImageCount || 0, beforeCount);
    const ok = Boolean(uploaded) && afterCount > baselineCount;
    this.uploadPreviewBaselineCount = baselineCount;

    this.imageAttachmentConfirmed = ok;
    if (ok) {
      this.imageUrlPreviewConfirmed = true;
      this.previewMode = "uploaded_photo";
      this.appendPreviewLog("image_upload_fallback_success", { before_count: beforeCount, after_count: afterCount });
      this.updateStatus("Image preview attached from URL.");
      return true;
    }

    this.appendPreviewLog("image_upload_fallback_failed", { before_count: beforeCount, after_count: afterCount });
    this.updateStatus("Image URL preview and uploaded image preview both failed. Not posting.", true);
    return false;
  }

  appendPreviewLog(event, payload = {}) {
    try {
      console.log(`[Blast ${VERSION}] ${event}`, payload);
    } catch (_) {}
  }

  async waitForImageUrlPreview(dialog, urls, timeoutMs = 12000, initialImageCount = null) {
    const cleanUrls = this.normalizeImageUrls(urls);
    if (cleanUrls.length === 0) return false;
    let activeDialog = dialog || this.getPostDialog();
    const startingImageCount = initialImageCount ?? this.countComposerImagePreviews(activeDialog);
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      activeDialog = this.getPostDialog() || activeDialog;
      if (this.hasImageUrlLinkPreview(activeDialog, cleanUrls, startingImageCount)) {
        this.urlPreviewEverSeen = true;
        this.lastPreviewSeenAt = Date.now();
        return true;
      }
      await this.sleep(150);
    }
    return false;
  }

  async waitForStableRequiredPreview(dialog, urls, stableMs = 1600, timeoutMs = 5000) {
    const imageUrls = this.normalizeImageUrls(urls);
    if (imageUrls.length === 0) return true;
    const started = Date.now();
    let stableStarted = 0;
    while (Date.now() - started < timeoutMs) {
      const activeDialog = this.getPostDialog() || dialog;
      if (this.hasRequiredPreview(activeDialog, imageUrls)) {
        if (!stableStarted) stableStarted = Date.now();
        if (Date.now() - stableStarted >= stableMs) return true;
      } else {
        stableStarted = 0;
      }
      await this.sleep(200);
    }
    return false;
  }

  async executeCaptionWithImagePreview(box, caption, urls, dialog) {
    return this.executePostWithUploadedMedia(box, caption, urls, dialog);
  }

  async executePostWithUploadedMedia(box, caption, urls, dialog) {
    const imageUrls = this.normalizeImageUrls(urls);
    const cleanCaption = this.stripImageUrlsFromCaption(caption, imageUrls);

    if (imageUrls.length === 0) {
      await this.executePaste(box, cleanCaption);
      this.expectedPostText = cleanCaption;
      this.expectedPostUrls = [];
      this.imageUrlPreviewConfirmed = true;
      this.imageAttachmentConfirmed = false;
      this.previewMode = "text_only";
      return true;
    }

    const activeDialog = this.getPostDialog() || dialog;
    const initialImageCount = this.countComposerImagePreviews(activeDialog);
    this.previewBaselineImageCount = initialImageCount;
    this.uploadPreviewBaselineCount = initialImageCount;
    this.imageUrlPreviewConfirmed = false;
    this.imageAttachmentConfirmed = false;
    this.previewMode = "";
    this.previewUrlUsed = "";
    this.captionInserted = false;
    this.urlPreviewEverSeen = false;
    this.lastPreviewSeenAt = 0;

    if (!this.hasRequiredPreview(activeDialog, imageUrls)) {
      const existingText = this.getComposerText(box);
      if (imageUrls.some((url) => existingText.includes(url)) || this.hasUnavailableContentPreview(activeDialog)) {
        this.updateStatus("Clearing stale image URL/link preview before media upload...");
        await this.clearComposer(box);
        await this.sleep(500);
        await this.removeUnavailableContentPreviews(this.getPostDialog() || activeDialog);
      }
    }

    let mediaReady = this.hasRequiredPreview(this.getPostDialog() || activeDialog, imageUrls);
    if (!mediaReady) {
      this.updateStatus("Attaching image media first from URL files...");
      mediaReady = await this.ensureUploadedImagePreview(activeDialog, imageUrls, "media_first_upload");
    } else {
      this.imageUrlPreviewConfirmed = true;
      this.imageAttachmentConfirmed = true;
      this.previewMode = this.previewMode || "uploaded_photo";
      this.updateStatus("Existing image media preview confirmed.");
    }
    if (!mediaReady) {
      this.imageUrlPreviewConfirmed = false;
      this.updateStatus("Image media upload preview did not appear. Not posting.", true);
      return false;
    }
    if (!await this.removeUnavailableContentPreviews(this.getPostDialog() || activeDialog)) {
      this.imageUrlPreviewConfirmed = false;
      this.updateStatus("Unavailable link preview remains in composer. Not posting.", true);
      return false;
    }

    const captionBox = this.findTextbox(this.getPostDialog() || activeDialog) || box;
    const captionReady = await this.pasteFinalCaptionAfterPreview(captionBox, cleanCaption, imageUrls, activeDialog);
    if (!captionReady) {
      this.imageUrlPreviewConfirmed = false;
      this.updateStatus("Caption or media preview missing after media-first insert. Not posting.", true);
      return false;
    }

    const stablePreview = await this.waitForMediaAttachmentReady(activeDialog, imageUrls, 2500, 30000);
    if (!stablePreview) {
      this.imageUrlPreviewConfirmed = false;
      this.updateStatus("Uploaded image media preview was not ready. Not posting.", true);
      return false;
    }

    this.expectedPostText = cleanCaption;
    this.expectedPostUrls = imageUrls;
    this.captionRepairCount = 0;
    return true;
  }

  async executeUnlock(box) {
    box.focus();
    await this.sleep(200);

    // Nudge with a space + backspace, firing full event chains
    this._fireCharEvents(box, " ");
    await this.sleep(300);

    const bsDown = new KeyboardEvent("keydown", { bubbles: true, composed: true, key: "Backspace", code: "Backspace", keyCode: 8 });
    box.dispatchEvent(bsDown);
    document.execCommand("delete", false, null);
    box.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: "deleteContentBackward" }));
    box.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, composed: true, key: "Backspace", code: "Backspace", keyCode: 8 }));
    await this.sleep(500);
  }

  // ═══════════════════════════════════════════════════════════════
  // PHOTO UPLOAD
  // ═══════════════════════════════════════════════════════════════
  

  /*
  async pasteImageFilesViaClipboard(dialog, files, initialPreviewCount) {
    if (!files?.length || !navigator.clipboard?.write || typeof ClipboardItem === "undefined") return false;
    if (!await this.focusCurrentTabForClipboard()) return false;

    const activeDialog = this.getPostDialog() || dialog;
    const box = this.findTextbox(activeDialog);
    if (!box) return false;

    const file = files[0];
    const type = file.type && file.type.startsWith("image/") ? file.type : "image/jpeg";
    try {
      const item = new ClipboardItem({ [type]: file });
      await navigator.clipboard.write([item]);
    } catch (error) {
      console.warn(`[Blast ${VERSION}] Image clipboard write failed: ${error?.message || error}`);
      return false;
    }

    this.reactClick(box);
    await this.sleep(120);
    box.focus();
    this.placeCaretAtEnd(box);

    try {
      const dt = new DataTransfer();
      dt.items.add(file);
      const pasteEvent = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        composed: true,
        clipboardData: dt,
      });
      if (!pasteEvent.clipboardData) {
        Object.defineProperty(pasteEvent, "clipboardData", { value: dt });
      }
      box.dispatchEvent(pasteEvent);
    } catch (_) {}

    try { document.execCommand("paste", false, null); } catch (_) {}
    for (const typeName of ["keydown", "keyup"]) {
      try {
        box.dispatchEvent(new KeyboardEvent(typeName, {
          bubbles: true,
          cancelable: true,
          composed: true,
          key: "v",
          code: "KeyV",
          keyCode: 86,
          which: 86,
          ctrlKey: true,
        }));
      } catch (_) {}
    }

    const started = Date.now();
    while (Date.now() - started < 10000) {
      if (this.countComposerImagePreviews(this.getPostDialog() || activeDialog) > initialPreviewCount) {
        this.updateStatus("Attached image by clipboard paste.");
        return true;
      }
      await this.sleep(500);
    }
    return false;
  }

  async uploadPhotos(dialog, urls) {
    if (!urls || urls.length === 0) return true;

    this.updateStatus("Uploading photos...");

    // 1. Find and click the Photo/Video trigger inside the composer
    const photoTriggerTexts = ["photo/video", "photo", "add photos/video", "add to your post"];
    const triggers = Array.from(dialog.querySelectorAll('div[role="button"], div[tabindex]'));
    let trigger = null;
    for (const t of photoTriggerTexts) {
      trigger = triggers.find(el => this.normalizeText(el.innerText || el.getAttribute("aria-label")).includes(t));
      if (trigger) break;
    }

    if (trigger) {
      this.reactClick(trigger);
      await this.sleep(1500);
    }

    // 2. Find the hidden file input (may be in dialog or document)
    let fileInput = dialog.querySelector('input[type="file"][accept*="image"]') ||
                    document.querySelector('input[type="file"][accept*="image"]');

    if (!fileInput) {
      console.log(`[Blast ${VERSION}] ⚠️ No file input found`);
      return false;
    }

    try {
      const files = [];
      for (let i = 0; i < Math.min(urls.length, 5); i++) {
        try {
          const response = await fetch(urls[i], { mode: "cors" });
          const blob = await response.blob();
          const file = new File([blob], `post_${i}.jpg`, { type: "image/jpeg" });
          files.push(file);
        } catch (e) {
          console.log(`[Blast ${VERSION}] Failed to fetch image ${i}: ${e}`);
        }
      }

      if (files.length === 0) return false;

      const dataTransfer = new DataTransfer();
      files.forEach(f => dataTransfer.items.add(f));
      fileInput.files = dataTransfer.files;
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
      fileInput.dispatchEvent(new Event("input", { bubbles: true }));

      await this.sleep(8000); // Wait for FB to render thumbnails
      this.updateStatus("Photos uploaded");
      return true;
    } catch (e) {
      console.log(`[Blast ${VERSION}] Photo upload error: ${e}`);
      return false;
    }
  }
  */

  async waitForUploadedPhotoPreview(dialog, initialPreviewCount, timeoutMs = 12000) {
    const baselineCount = Number.isFinite(initialPreviewCount)
      ? initialPreviewCount
      : this.countComposerImagePreviews(dialog);
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const activeDialog = this.getPostDialog() || dialog;
      if (this.countComposerImagePreviews(activeDialog) > baselineCount) {
        return true;
      }
      await this.sleep(500);
    }
    return false;
  }

  async pasteImageFilesViaClipboard(dialog, files, initialPreviewCount) {
    if (!files?.length || !navigator.clipboard?.write || typeof ClipboardItem === "undefined") return false;
    if (!await this.focusCurrentTabForClipboard()) return false;

    const activeDialog = this.getPostDialog() || dialog;
    const box = this.findTextbox(activeDialog);
    if (!box) return false;

    const file = files[0];
    const type = file.type && file.type.startsWith("image/") ? file.type : "image/jpeg";
    try {
      await navigator.clipboard.write([new ClipboardItem({ [type]: file })]);
    } catch (error) {
      console.warn(`[Blast ${VERSION}] Image clipboard write failed: ${error?.message || error}`);
      return false;
    }

    this.reactClick(box);
    await this.sleep(120);
    box.focus();
    this.placeCaretAtEnd(box);

    try {
      const dt = new DataTransfer();
      dt.items.add(file);
      const pasteEvent = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        composed: true,
        clipboardData: dt,
      });
      if (!pasteEvent.clipboardData) {
        Object.defineProperty(pasteEvent, "clipboardData", { value: dt });
      }
      box.dispatchEvent(pasteEvent);
    } catch (_) {}

    try { document.execCommand("paste", false, null); } catch (_) {}
    for (const typeName of ["keydown", "keyup"]) {
      try {
        box.dispatchEvent(new KeyboardEvent(typeName, {
          bubbles: true,
          cancelable: true,
          composed: true,
          key: "v",
          code: "KeyV",
          keyCode: 86,
          which: 86,
          ctrlKey: true,
        }));
      } catch (_) {}
    }

    const ok = await this.waitForUploadedPhotoPreview(activeDialog, initialPreviewCount, 10000);
    if (ok) this.updateStatus("Attached image by clipboard paste.");
    return ok;
  }

  async uploadPhotos(dialog, urls) {
    if (!urls || urls.length === 0) return true;
    this.updateStatus("Preparing image files for Facebook media upload...");

    const API_BASE = (await chrome.storage.local.get('fb_group_blast_settings'))
      ?.fb_group_blast_settings?.apiEndpoint || 'http://127.0.0.1:8000';
    const apiBase = String(API_BASE || "http://127.0.0.1:8000").replace(/\/+$/, "");
    const cleanUrls = this.normalizeImageUrls(urls);

    const files = [];
    for (let i = 0; i < Math.min(cleanUrls.length, 4); i++) {
      try {
        const blob = await this.fetchImageForUpload(cleanUrls[i], apiBase);
        if (!blob) throw new Error("image_fetch_failed");
        files.push(new File([blob], `post_${i}.jpg`, { type: blob.type || 'image/jpeg' }));
      } catch (e) {
        console.log(`[Blast] Image fetch failed: ${e}`);
      }
    }

    if (files.length === 0) return false;

    const dt = new DataTransfer();
    files.forEach(f => dt.items.add(f));

    let activeDialog = this.getPostDialog() || dialog;
    const initialPreviewCount = this.countComposerImagePreviews(activeDialog);
    this.uploadPreviewBaselineCount = initialPreviewCount;

    const photoBtn = this.findPhotoVideoButton(activeDialog);
    if (photoBtn) {
      this.reactClick(photoBtn);
      await this.sleep(1800);
      activeDialog = this.getPostDialog() || activeDialog;
    }

    let fileInputs = this.getImageFileInputs(activeDialog);
    if (fileInputs.length === 0) {
      this.updateStatus("No Facebook photo input found. Trying image clipboard paste...", true);
      if (await this.pasteImageFilesViaClipboard(activeDialog, files, initialPreviewCount)) {
        return true;
      }
      this.updateStatus("No Facebook image file input found.", true);
      return false;
    }

    const setFiles = (input) => {
      try {
        input.files = dt.files;
      } catch (_) {
        const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "files");
        if (descriptor?.set) descriptor.set.call(input, dt.files);
        else Object.defineProperty(input, "files", { value: dt.files, configurable: true });
      }
      for (const eventName of ["input", "change"]) {
        input.dispatchEvent(new Event(eventName, { bubbles: true, cancelable: true, composed: true }));
      }
      input.dispatchEvent(new InputEvent("input", {
        bubbles: true,
        cancelable: true,
        composed: true,
        inputType: "insertFromDrop",
      }));
    };

    for (const fileInput of fileInputs.slice(0, 5)) {
      setFiles(fileInput);
      for (const type of ["dragenter", "dragover", "drop"]) {
        try {
          activeDialog.dispatchEvent(new DragEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            dataTransfer: dt,
          }));
        } catch (_) {}
      }
      if (await this.waitForUploadedPhotoPreview(activeDialog, initialPreviewCount, 25000)) {
        this.updateStatus(`Attached ${files.length} image file(s).`);
        return true;
      }
    }

    for (const type of ["dragenter", "dragover", "drop"]) {
      try {
        (this.getPostDialog() || activeDialog).dispatchEvent(new DragEvent(type, {
          bubbles: true,
          cancelable: true,
          composed: true,
          dataTransfer: dt,
        }));
      } catch (_) {}
    }
    if (await this.waitForUploadedPhotoPreview(activeDialog, initialPreviewCount, 15000)) {
      this.updateStatus(`Attached ${files.length} image file(s).`);
      return true;
    }

    this.updateStatus("File input upload did not render a preview. Trying image clipboard paste...", true);
    if (await this.pasteImageFilesViaClipboard(activeDialog, files, initialPreviewCount)) {
      return true;
    }

    this.updateStatus("Image file upload dispatched; preview not confirmed.", true);
    return false;
  }
  

  // ═══════════════════════════════════════════════════════════════
  // POST BUTTON DETECTION
  // ═══════════════════════════════════════════════════════════════
  
  /*
  findPostButton(dialog) {
    if (!dialog) return null;

    const selectors = [
      '[data-testid="react-composer-post-button"]',
      'div[aria-label*="Post"][role="button"]:not([aria-disabled="true"])',
      'div[aria-label*="post"][role="button"]:not([aria-disabled="true"])',
      'div[aria-label*="পোস্ট"][role="button"]'
    ];
    for (const sel of selectors) {
      try {
        const btn = dialog.querySelector(sel);
        if (btn && this.isVisible(btn) && btn.getAttribute("aria-disabled") !== "true") {
          return btn;
        }
      } catch(e) {}
    }

    const BLACKLIST = ["add", "photo", "video", "feeling", "tag", "check", "gif", "more", "comment", "cancel"];
    const allBtns = Array.from(dialog.querySelectorAll('div[role="button"], button'));
    const candidates = allBtns.filter(b => {
      if (!this.isVisible(b)) return false;
      if (b.getAttribute("aria-disabled") === "true") return false;
      const text = this.normalizeText(b.innerText || b.getAttribute("aria-label") || "");
      return !BLACKLIST.some(bl => text.includes(bl)) && text.length < 50;
    });

    const POST_TEXTS = ["post", "পোস্ট", "পোস্ট করুন"];
    let btn = candidates.find(b => POST_TEXTS.some(t =>
      this.normalizeText(b.innerText || b.getAttribute("aria-label") || "").includes(t)
    ));
    if (btn) return btn;

    btn = candidates.find(b => {
      const bg = window.getComputedStyle(b).backgroundColor;
      const rgb = bg.match(/\d+/g)?.map(Number);
      return rgb && rgb[2] > 200 && rgb[2] > rgb[1] + 50;
    });
    if (btn) return btn;

    const dialogRect = dialog.getBoundingClientRect();
    const bottomBtns = candidates.filter(b => {
      const r = b.getBoundingClientRect();
      return r.width > 50 && ((r.bottom - dialogRect.top) / dialogRect.height > 0.7);
    });
    return bottomBtns[bottomBtns.length - 1] || null;
  }
  */
  

  
  findPostButton(dialog) {
    if (!dialog) return null;

    // Priority 1: data-testid (most reliable)
    const testid = dialog.querySelector('[data-testid="react-composer-post-button"]');
    if (testid && this.isVisible(testid) && testid.getAttribute("aria-disabled") !== "true") {
      return testid;
    }

    // Priority 2: score all role="button" elements
    const POST_TERMS = ["post", "share", "পোস্ট", "পোস্ট করুন", "শেয়ার"];
    const BLACKLIST  = ["photo", "video", "feeling", "tag", "gif", "activity",
                        "cancel", "comment", "reply", "add", "emoji", "sticker",
                        "ছবি", "ভিডিও", "বাতিল"];

    const scored = Array.from(dialog.querySelectorAll('[role="button"], button'))
      .filter(b => this.isVisible(b) && b.getAttribute("aria-disabled") !== "true")
      .map(b => {
        const rawText = (b.innerText || b.getAttribute("aria-label") || "").trim();
        const text = this.normalizeText(rawText);
        if (BLACKLIST.some(bl => text.includes(bl))) return { el: b, score: -1 };

        let score = 0;
        if (POST_TERMS.some(t => text === t)) score += 10;           // exact match
        else if (POST_TERMS.some(t => text.includes(t))) score += 5; // partial match

        // Blue background heuristic (Facebook primary button)
        const bg = window.getComputedStyle(b).backgroundColor;
        const rgb = bg.match(/\d+/g)?.map(Number);
        if (rgb && rgb[2] > 140 && rgb[2] > rgb[0] + 40 && rgb[2] > rgb[1] + 20) score += 3;

        // Position: buttons in bottom 30% of dialog rank higher
        const dialogRect = dialog.getBoundingClientRect();
        const btnRect = b.getBoundingClientRect();
        const relY = (btnRect.bottom - dialogRect.top) / dialogRect.height;
        if (relY > 0.7) score += 2;

        // Width: post buttons are typically wider than icon buttons
        if (btnRect.width > 60) score += 1;

        return { el: b, score };
      })
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score);

    return scored[0]?.el || null;
  }

  async clickPostButton(btn) {
    if (this.hasClickedPost) {
      console.log(`[Blast ${VERSION}] Post click already sent for this tab; refusing duplicate click.`);
      return true;
    }
    if (!btn || !document.contains(btn)) return false;
    this.hasClickedPost = true;
    await this.markThisGroupPosted();
    console.log(`[Blast ${VERSION}] Clicking Post once: "${btn.innerText?.trim()}"`);
    try {
      this.reactClick(btn);
    } catch (_) {
      try { btn.click?.(); } catch (_) {}
    }
    await this.sleep(3500);
    return true;
  }
  // ═══════════════════════════════════════════════════════════════
  // MAIN STATE MACHINE
  // ═══════════════════════════════════════════════════════════════

  async runStepByStep() {
    if (this.isBusy || this.hasCompleted) return;
    this.isBusy = true;
    this.simulateTabActive();

    try {
      const data = await chrome.storage.local.get([
        "autoPasteActive", "activeCaption", "autoPostEnabled",
        "autoCloseEnabled", "activeSessionId", "sessionExpiresAt",
        "activeImageUrls"
      ]);

      if (!data.autoPasteActive || (data.sessionExpiresAt && Date.now() > data.sessionExpiresAt)) {
        this.stop();
        return;
      }

      if (!await this.isActiveBlastTab()) {
        this.updateStatus("Inactive blast tab detected. Stopping to prevent duplicate post.", true);
        this.hasCompleted = true;
        this.stop();
        return;
      }

      this.sessionKey = `fb-blast-done:${data.activeSessionId}`;
      if (sessionStorage.getItem(this.sessionKey) === "done") {
        this.hasCompleted = true;
        this.stop();
        return;
      }

      if (await this.hasAlreadyPostedThisGroup(data.activeSessionId)) {
        this.updateStatus("This group was already handled for this blast. Skipping duplicate.", true);
        this.finish(false);
        return;
      }

      this.imageUrls = data.activeImageUrls || [];

      switch (this.currentState) {
        case STATE.IDLE:
          this.currentState = STATE.WAITING_FOR_FEED;
          this.updateStatus("Initializing...");
          break;

        case STATE.WAITING_FOR_FEED: {
          const trigger = this.findTrigger();
          if (trigger) {
            this.currentState = STATE.OPENING_MODAL;
            this.updateStatus("Opening post modal...");
            this.reactClick(trigger);
            this.lastClickTime = Date.now();
          } else {
            this.updateStatus("Waiting for 'Write something'...");
          }
          break;
        }

        case STATE.OPENING_MODAL: {
          const dialog = this.getPostDialog();
          if (dialog) {
            this.currentState = STATE.PASTING_CAPTION;
            this.updateStatus("Modal open. Pasting...");
          } else if (Date.now() - this.lastClickTime > 4000) {
            const retry = this.findTrigger();
            if (retry) this.reactClick(retry);
            this.lastClickTime = Date.now();
          }
          break;
        }

        case STATE.PASTING_CAPTION: {
          const dialog = this.getPostDialog();
          if (!dialog) {
            this.currentState = STATE.OPENING_MODAL;
            return;
          }
          const box = this.findTextbox(dialog);
          if (box) {
            const baseCaption = String(data.activeCaption || "").trim();
            const captionUrls = baseCaption.match(/https?:\/\/[^\s]+/g) || [];
            const imageLines = this.normalizeImageUrls([...(this.imageUrls || []), ...captionUrls]);
            const prepared = await this.executePostWithUploadedMedia(box, baseCaption, imageLines, dialog);
            if (prepared === false) {
              this.completeWithoutPost("Skipped: image media preview did not appear.");
              return;
            }
            this.currentState = STATE.UPLOADING_PHOTO;
          }
          break;
        }

        case STATE.UPLOADING_PHOTO: {
          const dialog = this.getPostDialog();
          if (dialog && this.imageUrls.length > 0) {
            if (!this.imageUrlPreviewConfirmed || !await this.waitForMediaAttachmentReady(dialog, this.imageUrls, 1800, 20000)) {
              this.completeWithoutPost("Skipped: image media preview missing before posting.");
              return;
            }
            this.updateStatus(`Image media preview confirmed (${this.previewMode || "uploaded_photo"}).`);
          }
          this.currentState = STATE.UNLOCKING_POST;
          break;
        }

        case STATE.UNLOCKING_POST: {
          const box = this.findTextbox(this.getPostDialog());
          if (box) {
            await this.executeUnlock(box);
            this.currentState = STATE.HUMAN_REVIEW;
          }
          break;
        }

        case STATE.HUMAN_REVIEW: {
          if (!this.reviewStartTime) {
            this.reviewDuration = 2000 + Math.random() * 1000;
            this.reviewStartTime = Date.now();
          }
          if (Date.now() - this.reviewStartTime >= this.reviewDuration) {
            const reviewOnly = true;
            if (reviewOnly) {
              this.updateStatus("Review ready. Manual publish required.", true);
              this.completeWithoutPost("Review complete. Manual publish required.");
              return;
            }
            this.currentState = STATE.CLICKING_POST;
            this.clickRetryCount = 0;
          } else {
            this.updateStatus(`Reviewing... ${Math.ceil((this.reviewDuration - (Date.now() - this.reviewStartTime))/1000)}s`);
          }
          break;
        }

        case STATE.CLICKING_POST: {
          if (!data.autoPostEnabled) {
            this.finish(false);
            return;
          }

          const dialog = this.getPostDialog();
          if (!dialog) {
            this.finish(data.autoCloseEnabled);
            return;
          }

          const box = this.findTextbox(dialog);
          if (box) {
            const baseCaption = String(data.activeCaption || "").trim();
            const captionUrls = baseCaption.match(/https?:\/\/[^\s]+/g) || [];
            const imageLines = this.normalizeImageUrls([...(this.imageUrls || []), ...captionUrls]);
            const expectedText = this.expectedPostText || this.buildCaptionWithImageUrls(baseCaption, imageLines);
            if (imageLines.length > 0 && (!this.imageUrlPreviewConfirmed || !await this.waitForMediaAttachmentReady(dialog, imageLines, 1800, 20000))) {
              if (this.captionRepairCount < this.captionRepairMax) {
                this.captionRepairCount += 1;
                this.updateStatus(`Image media preview missing. Re-attaching media ${this.captionRepairCount}/${this.captionRepairMax}...`, true);
                const rebuilt = await this.executePostWithUploadedMedia(box, baseCaption, imageLines, dialog);
                if (rebuilt === false) {
                  this.completeWithoutPost("Skipped: image media preview did not appear.");
                  return;
                }
                this.reviewStartTime = null;
                this.currentState = STATE.HUMAN_REVIEW;
                return;
              }
              this.updateStatus("Image media preview still missing. Not posting.", true);
              this.completeWithoutPost("Skipped: image media preview did not appear.");
              return;
            }
            if (!this.composerHasFinalPostText(box, expectedText, imageLines)) {
              if (this.captionRepairCount < this.captionRepairMax) {
                this.captionRepairCount += 1;
                this.updateStatus(`Post content missing. Repairing caption ${this.captionRepairCount}/${this.captionRepairMax}...`, true);
                const repaired = await this.executePostWithUploadedMedia(box, baseCaption, imageLines, dialog);
                if (repaired === false) {
                  this.completeWithoutPost("Skipped: image media preview did not appear.");
                  return;
                }
                this.reviewStartTime = null;
                this.currentState = STATE.HUMAN_REVIEW;
                return;
              }
              this.updateStatus("Post content still missing. Not posting.", true);
              this.finish(false);
              return;
            }
          }

          if (this.hasUnavailableContentPreview(dialog)) {
            const removed = await this.removeUnavailableContentPreviews(dialog);
            if (!removed) {
              this.completeWithoutPost("Skipped: unavailable Facebook link preview card remains.");
              return;
            }
          }

          const postBtn = this.findPostButton(dialog);
          if (postBtn) {
            this.updateStatus("🎯 AUTO-POSTING...");
            const success = await this.clickPostButton(postBtn);
            if (success || this.clickRetryCount++ > 3) {
              this.finish(data.autoCloseEnabled);
            }
          } else {
            this.clickRetryCount++;
            if (this.clickRetryCount > this.clickRetryMax) {
              this.updateStatus("❌ Post button not found", true);
              this.finish(false);
            } else {
              this.updateStatus(`Hunting POST button... ${this.clickRetryCount}/${this.clickRetryMax}`);
            }
          }
          break;
        }

        case STATE.COMPLETED:
          this.stop();
          break;
      }
    } catch (err) {
      const message = err?.message || String(err || "Unknown error");
      if (/preview|post content|blocked before posting|skipped/i.test(message)) {
        console.warn(`[Blast ${VERSION}] Controlled skip: ${message}`);
        this.completeWithoutPost(message);
      } else {
        console.error(`[Blast ${VERSION}] Error:`, err);
        this.updateStatus(message, true);
      }
    } finally {
      this.isBusy = false;
    }
  }

  completeWithoutPost(reason) {
    if (this.completionSent) return;
    this.completionSent = true;
    this.currentState = STATE.COMPLETED;
    this.hasCompleted = true;
    this.stop();
    this.updateStatus(reason || "Skipped before posting.", true);
    chrome.runtime.sendMessage({
      type: "TAB_COMPLETE",
      url: window.location.href,
      skipped: true,
      reason: reason || "blocked_before_posting",
    });
  }

  finish(autoClose) {
    if (this.completionSent) return;
    this.completionSent = true;
    this.currentState = STATE.COMPLETED;
    this.hasCompleted = true;
    this.stop();
    this.updateStatus("✅ POST COMPLETE!");
    if (this.sessionKey) sessionStorage.setItem(this.sessionKey, "done");
    // ... existing code ...
    chrome.runtime.sendMessage({ type: "TAB_COMPLETE", url: window.location.href });
  }

  stop() {
    if (this.watchTimer) clearInterval(this.watchTimer);
    if (this.observer) this.observer.disconnect();
    this.isRunning = false;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.simulateTabActive();

    chrome.storage.local.get(["pageLoadDelayMs"], (res) => {
      const configuredDelay = res.pageLoadDelayMs === undefined ? 500 : Number(res.pageLoadDelayMs);
      const delay = Math.max(0, Number.isFinite(configuredDelay) ? configuredDelay : 500);
      setTimeout(() => {
        this.runStepByStep();
        this.watchTimer = setInterval(() => this.runStepByStep(), 1000);
        this.observer = new MutationObserver(() => this.runStepByStep());
        this.observer.observe(document.body, { childList: true, subtree: true });
      }, delay);
    });
  }
}

if (window.location.href.includes("facebook.com/groups/")) {
  if (
    window.__fbGroupPosterBot
    && window.__fbGroupPosterBot.version !== VERSION
    && typeof window.__fbGroupPosterBot.stop === "function"
  ) {
    try { window.__fbGroupPosterBot.stop(); } catch (_) {}
  }
  if (
    !window.__fbGroupPosterBot
    || window.__fbGroupPosterBot.hasCompleted
    || window.__fbGroupPosterBot.version !== VERSION
  ) {
    window.__fbGroupPosterBot = new FacebookGroupPoster();
  }
  window.__fbGroupPosterBot.start();
}
}
