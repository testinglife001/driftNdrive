/**
 * FB Group Draft Assistant - Content Script
 * Human-in-the-Loop: Fills composer, uploads images, waits for user to manually click Post.
 * Reuses proven Lexical typing and photo upload patterns from legacy extension.
 */

const VERSION = "v1.0.0-draft-assist";

const STATE = {
  IDLE: "IDLE",
  WAITING_FOR_FEED: "WAITING_FOR_FEED",
  OPENING_MODAL: "OPENING_MODAL",
  PASTING_CAPTION: "PASTING_CAPTION",
  UPLOADING_PHOTO: "UPLOADING_PHOTO",
  UNLOCKING_POST: "UNLOCKING_POST",
  HUMAN_REVIEW: "HUMAN_REVIEW",
  WARMUP_MODE: "WARMUP_MODE",
  COMPLETED: "COMPLETED",
};

class DraftAssistantContent {
  constructor() {
    this.overlay = null;
    this.isRunning = false;
    this.isBusy = false;
    this.hasCompleted = false;
    this.currentState = STATE.IDLE;
    this.watchTimer = null;
    this.observer = null;
    this.draft = null;
    this.sessionId = null;
    this.lastStatus = "";
    this.imageUrls = [];
    this.initOverlay();
    this.listenForMessages();
  }

  initOverlay() {
    if (document.getElementById("draft-assistant-overlay")) {
      this.overlay = document.getElementById("draft-assistant-overlay");
      return;
    }
    this.overlay = document.createElement("div");
    this.overlay.id = "draft-assistant-overlay";
    this.overlay.className = "draft-assistant-overlay";
    this.overlay.innerHTML = `
      <div class="da-header">
        <span class="da-icon">🛡️</span>
        <span class="da-title">Draft Assistant ${VERSION}</span>
      </div>
      <div class="da-status">Initializing...</div>
      <div class="da-disclaimer">
        This tool assists with drafting posts. You must manually click Post and comply with Facebook's Community Standards.
      </div>
    `;
    document.documentElement.appendChild(this.overlay);
  }

  updateStatus(msg, isError = false) {
    if (!this.overlay || this.lastStatus === msg) return;
    this.lastStatus = msg;
    const statusEl = this.overlay.querySelector(".da-status");
    if (statusEl) {
      statusEl.textContent = msg;
      statusEl.className = `da-status ${isError ? "da-error" : ""}`;
    }
    console.log(`[DraftAssistant] ${this.currentState} -> ${msg}`);
  }

  listenForMessages() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === "PROCESS_DRAFT") {
        this.draft = message.draft;
        this.sessionId = message.sessionId;
        this.start();
        sendResponse({ success: true });
      } else if (message.type === "WARMUP_MODE") {
        this.draft = message.draft;
        this.sessionId = message.sessionId;
        this.startWarmup();
        sendResponse({ success: true });
      }
      return true;
    });
  }

  sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  normalizeText(val) {
    return (val || "").replace(/\s+/g, " ").trim().toLowerCase();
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

  // ═══════════════════════════════════════════════════════════════
  // LEXICAL-COMPATIBLE TYPING (from legacy extension)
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

  async executePaste(box, text) {
    box.focus();
    await this.sleep(400);

    // Select all + delete
    box.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "a", code: "KeyA", ctrlKey: true }));
    document.execCommand("selectAll", false, null);
    box.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, key: "a", code: "KeyA", ctrlKey: true }));
    await this.sleep(100);

    const delDown = new KeyboardEvent("keydown", { bubbles: true, key: "Backspace", code: "Backspace", keyCode: 8 });
    box.dispatchEvent(delDown);
    document.execCommand("delete", false, null);
    box.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: "deleteContentBackward" }));
    box.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, key: "Backspace", code: "Backspace", keyCode: 8 }));
    await this.sleep(200);

    const expected = this.normalizeForCompare(text);

    this.updateStatus("Typing caption...");
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      this._fireCharEvents(box, char);

      const baseDelay = char === " " || char === "\n" ? 55 : 30;
      await this.sleep(baseDelay + Math.floor(Math.random() * 25));

      if (i % 80 === 0 && i > 0) {
        this.updateStatus(`Typing caption (${Math.round((i / text.length) * 100)}%)...`);
      }
    }
    await this.sleep(700);

    let typed = this.getComposerText(box);
    let ok = typed.includes(expected) || expected.includes(typed);
    if (ok && typed.length >= Math.max(20, expected.length - 10)) return;

    this.updateStatus("Fixing truncated caption...");
    document.execCommand("selectAll", false, null);
    document.execCommand("delete", false, null);
    box.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: "deleteContentBackward" }));
    await this.sleep(250);
    await this.pasteWholeText(box, text);

    typed = this.getComposerText(box);
    ok = typed.includes(expected) || expected.includes(typed);
    if (ok && typed.length >= Math.max(20, expected.length - 10)) return;

    this.updateStatus("Applying chunked fallback...");
    document.execCommand("selectAll", false, null);
    document.execCommand("delete", false, null);
    box.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: "deleteContentBackward" }));
    await this.sleep(250);
    const chunks = text.match(/[\s\S]{1,180}/g) || [text];
    for (const chunk of chunks) {
      await this.pasteWholeText(box, chunk);
      await this.sleep(80);
    }

    typed = this.getComposerText(box);
    if (!(typed.includes(expected) || expected.includes(typed))) {
      console.warn(`[DraftAssistant] Caption mismatch after retries. typed=${typed.length}, expected=${expected.length}`);
    }
  }

  async executeUnlock(box) {
    box.focus();
    await this.sleep(200);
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
  // PHOTO UPLOAD (from legacy extension)
  // ═══════════════════════════════════════════════════════════════

  async uploadPhotos(dialog, urls) {
    if (!urls || urls.length === 0) return true;
    this.updateStatus("Uploading photos...");

    const photoTriggerTexts = ["photo/video", "photo", "add photos/video", "add to your post"];
    const triggers = Array.from(dialog.querySelectorAll('div[role="button"], div[tabindex]'));
    let trigger = null;
    for (const t of photoTriggerTexts) {
      trigger = triggers.find(el => this.normalizeText(el.innerText || el.getAttribute("aria-label")).includes(t));
      if (trigger) break;
    }

    if (trigger) {
      trigger.click();
      await this.sleep(1500);
    }

    let fileInput = dialog.querySelector('input[type="file"][accept*="image"]') ||
                    document.querySelector('input[type="file"][accept*="image"]');

    if (!fileInput) {
      console.log(`[DraftAssistant] No file input found`);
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
          console.log(`[DraftAssistant] Failed to fetch image ${i}: ${e}`);
        }
      }

      if (files.length === 0) return false;

      const dataTransfer = new DataTransfer();
      files.forEach(f => dataTransfer.items.add(f));
      fileInput.files = dataTransfer.files;
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
      fileInput.dispatchEvent(new Event("input", { bubbles: true }));

      await this.sleep(8000);
      this.updateStatus("Photos uploaded");
      return true;
    } catch (e) {
      console.log(`[DraftAssistant] Photo upload error: ${e}`);
      return false;
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // DOM HELPERS
  // ═══════════════════════════════════════════════════════════════

  getPostDialog() {
    const dialogs = Array.from(document.querySelectorAll('div[role="dialog"]'));
    return dialogs.find((d) => {
      if (!this.isVisible(d)) return false;
      const text = this.normalizeText(d.innerText || d.textContent);
      return (text.includes("create post") || text.includes("write something") ||
              text.includes("public post") || text.includes("post")) && 
              !text.includes("comment") && !text.includes("reply");
    }) || null;
  }

  findTextbox(root) {
    const selectors = [
      'div[contenteditable="true"][data-lexical-editor="true"]',
      'div[role="textbox"][contenteditable="true"]',
      'div[aria-label*="Write something"][contenteditable="true"]',
      'div[aria-label*="Create a public post"][contenteditable="true"]',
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
    const triggerTexts = ["write something", "create a public post", "tell members something", "post"];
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
  // MAIN STATE MACHINE
  // ═══════════════════════════════════════════════════════════════

  async runStepByStep() {
    if (this.isBusy || this.hasCompleted) return;
    this.isBusy = true;

    try {
      switch (this.currentState) {
        case STATE.IDLE:
          this.currentState = STATE.WAITING_FOR_FEED;
          this.updateStatus("Initializing...");
          break;

        case STATE.WAITING_FOR_FEED: {
          const trigger = this.findTrigger();
          if (trigger) {
            this.currentState = STATE.OPENING_MODAL;
            this.updateStatus("Opening post composer...");
            trigger.click();
          } else {
            this.updateStatus("Waiting for composer trigger...");
          }
          break;
        }

        case STATE.OPENING_MODAL: {
          const dialog = this.getPostDialog();
          if (dialog) {
            this.currentState = STATE.PASTING_CAPTION;
            this.updateStatus("Composer open. Typing caption...");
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
            await this.executePaste(box, this.draft?.caption || "");
            this.currentState = STATE.UPLOADING_PHOTO;
          }
          break;
        }

        case STATE.UPLOADING_PHOTO: {
          const dialog = this.getPostDialog();
          if (dialog && this.imageUrls.length > 0) {
            await this.uploadPhotos(dialog, this.imageUrls);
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
          this.showHumanReviewOverlay();
          break;
        }

        case STATE.COMPLETED:
          this.stop();
          break;
      }
    } catch (err) {
      console.error(`[DraftAssistant] Error:`, err);
      this.updateStatus(err.message, true);
    } finally {
      this.isBusy = false;
    }
  }

  showHumanReviewOverlay() {
    this.updateStatus("✅ Draft ready! Please review and click Facebook's Post button.");
    
    // Add action buttons to overlay
    const actionsDiv = document.createElement("div");
    actionsDiv.className = "da-actions";
    actionsDiv.innerHTML = `
      <button class="da-btn da-btn-success" id="da-btn-posted">✅ I Posted It</button>
      <button class="da-btn da-btn-skip" id="da-btn-skip">❌ Skip</button>
      <button class="da-btn da-btn-rate-limit" id="da-btn-rate-limit">⚠️ Rate Limited</button>
    `;
    
    const existingActions = this.overlay.querySelector(".da-actions");
    if (existingActions) existingActions.remove();
    this.overlay.appendChild(actionsDiv);

    document.getElementById("da-btn-posted").onclick = () => {
      this.reportResult("posted");
    };
    document.getElementById("da-btn-skip").onclick = () => {
      this.reportResult("skipped");
    };
    document.getElementById("da-btn-rate-limit").onclick = () => {
      this.reportResult("rate_limited");
    };
  }

  reportResult(result) {
    this.hasCompleted = true;
    this.stop();
    
    chrome.runtime.sendMessage({
      type: "DRAFT_RESULT",
      draftId: this.draft?.draft_id,
      result: result,
      details: {
        postUrl: window.location.href,
      },
    });

    this.updateStatus(`Result: ${result}. Thank you!`);
    
    // Remove action buttons
    const actions = this.overlay.querySelector(".da-actions");
    if (actions) actions.remove();
  }

  // ═══════════════════════════════════════════════════════════════
  // WARMUP MODE
  // ═══════════════════════════════════════════════════════════════

  startWarmup() {
    this.currentState = STATE.WARMUP_MODE;
    this.isRunning = true;
    this.updateStatus("🔥 WARMUP MODE: Please like or comment on 1-2 posts in this group first.");
    
    const actionsDiv = document.createElement("div");
    actionsDiv.className = "da-actions";
    actionsDiv.innerHTML = `
      <button class="da-btn da-btn-success" id="da-btn-warmup-done">✅ Done - I've Engaged</button>
    `;
    
    this.overlay.appendChild(actionsDiv);
    
    document.getElementById("da-btn-warmup-done").onclick = () => {
      chrome.runtime.sendMessage({
        type: "WARMUP_DONE",
        groupId: this.draft?.group_id,
      });
      this.updateStatus("Warmup complete! Fetching next draft...");
      actionsDiv.remove();
      this.hasCompleted = true;
      this.stop();
    };
  }

  // ═══════════════════════════════════════════════════════════════
  // LIFECYCLE
  // ═══════════════════════════════════════════════════════════════

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.imageUrls = this.draft?.image_urls || [];
    
    this.runStepByStep();
    this.watchTimer = setInterval(() => this.runStepByStep(), 1000);
    this.observer = new MutationObserver(() => this.runStepByStep());
    this.observer.observe(document.body, { childList: true, subtree: true });
  }

  stop() {
    if (this.watchTimer) clearInterval(this.watchTimer);
    if (this.observer) this.observer.disconnect();
    this.isRunning = false;
  }
}

// Initialize
if (window.location.href.includes("facebook.com/groups/")) {
  window.draftAssistant = new DraftAssistantContent();
}

