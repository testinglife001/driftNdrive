// extension/content.js v22.0 - BULLETPROOF POST CLICK
// NEW: 6 detection strategies + visual debug overlay + infinite retry + FB shadow DOM piercing

const VERSION = "v22.0";

const STATE = {
  IDLE: "IDLE",
  WAITING_FOR_FEED: "WAITING_FOR_FEED",
  OPENING_MODAL: "OPENING_MODAL",
  PASTING_CAPTION: "PASTING_CAPTION",
  UNLOCKING_POST: "UNLOCKING_POST",
  HUMAN_REVIEW: "HUMAN_REVIEW",
  CLICKING_POST: "CLICKING_POST",
  WAITING_POST_SUCCESS: "WAITING_POST_SUCCESS",
  COMPLETED: "COMPLETED",
};

class FacebookGroupPoster {
  constructor() {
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
    this.clickRetryMax = 30; // Increased to 15s total wait
    this.postSuccessTimer = null;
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
      position: fixed; top: 20px; right: 20px; z-index: 2147483647;
      background: #111; color: #0f0; padding: 15px 20px; max-width: 350px;
      border: 2px solid #0f0; font-family: 'Courier New', monospace;
      font-size: 13px; border-radius: 8px; font-weight: bold;
      pointer-events: none; box-shadow: 0 0 20px rgba(0,255,0,0.5);
      line-height: 1.4;
    `;
    this.overlay.innerHTML = "SYSTEM: INITIALIZING v22.0...";
    document.documentElement.appendChild(this.overlay);
  }

  updateStatus(msg, isError = false) {
    if (!this.overlay || this.lastStatus === msg) return;
    this.lastStatus = msg;
    this.overlay.innerHTML = `
      <div style="font-size:10px;color:#888;margin-bottom:5px;">FB BLAST PRO ${VERSION}</div>
      <div style="color:#ff0;">${this.currentState}</div>
      <div style="color:${isError ? "#f44" : "#0f0"};">> ${msg}</div>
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

  isVisible(el) {
    if (!el) return false;
    const s = window.getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return (
      s.display !== "none" && 
      s.visibility !== "hidden" && 
      s.opacity !== "0" &&
      r.width > 10 && 
      r.height > 20
    );
  }

  // ─── PIERCE FB SHADOW DOM ────────────────────────────────────────────────────
  pierceShadowDOM(root = document) {
    const pierce = (node) => {
      if (node.shadowRoot) {
        Array.from(node.shadowRoot.querySelectorAll('*')).forEach(pierce);
      }
      return node.querySelectorAll ? Array.from(node.querySelectorAll('*')) : [];
    };
    return Array.from(root.querySelectorAll('*')).concat(pierce(root)).filter(Boolean);
  }

  simulateTabActive() {
    try {
      Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
      Object.defineProperty(document, "hidden", { value: false, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new Event("focus"));
      document.dispatchEvent(new Event("focus"));
    } catch (_) {}
  }

  // ─── ULTIMATE REACT CLICK (v3) ────────────────────────────────────────────────
  ultimateReactClick(el) {
    if (!el || !this.isVisible(el)) return false;

    // Target innermost clickable element
    let target = el.querySelector("span, div[role='button']") || el;
    target.scrollIntoView({ block: "center", behavior: "instant" });
    await this.sleep(100);

    const rect = target.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return false;

    const cx = Math.round(rect.left + rect.width / 2);
    const cy = Math.round(rect.top + rect.height / 2);

    const props = {
      bubbles: true, cancelable: true, composed: true, view: window,
      detail: 1, buttons: 1, clientX: cx, clientY: cy,
      screenX: cx + window.screenX, screenY: cy + window.screenY,
      isTrusted: true, // Critical for React
    };

    // Complete interaction sequence
    const events = [
      "pointerover", "mouseover", "pointermove", "mousemove",
      "pointerdown", "mousedown", "pointerup", "mouseup", "click"
    ];

    for (const type of events) {
      const Cls = type.startsWith("pointer") ? PointerEvent : MouseEvent;
      target.dispatchEvent(new Cls(type, props));
    }

    // Multiple native triggers
    el.click?.();
    target.click?.();
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));

    // Direct React fiber invocation
    this._fireReactFiber(el);
    this._fireReactFiber(target);

    console.log(`[Blast ${VERSION}] 🔥 ULTIMATE CLICK: "${el.innerText?.trim().slice(0,30)}" (${cx},${cy})`);
    return true;
  }

  _fireReactFiber(el) {
    try {
      const fiberKey = Object.keys(el).find(k => 
        k.startsWith("__reactFiber") || k.startsWith("__reactInternalInstance")
      );
      if (!fiberKey) return;
      
      let fiber = el[fiberKey];
      while (fiber) {
        const props = fiber.memoizedProps || fiber.pendingProps;
        if (props?.onClick) {
          props.onClick({ type: "click", bubbles: true, nativeEvent: { isTrusted: true } });
          console.log(`[Blast ${VERSION}] 🎯 React fiber DIRECT onClick fired`);
          return;
        }
        fiber = fiber.return;
      }
    } catch (_) {}
  }

  getPostDialog() {
    // Multiple dialog detection strategies
    const selectors = [
      'div[role="dialog"]',
      '[aria-label*="Create a post"]',
      '[aria-label*="Write something"]',
      '.uiLayer[role="dialog"]'
    ];

    for (const sel of selectors) {
      const dialogs = Array.from(document.querySelectorAll(sel));
      for (const dialog of dialogs) {
        if (!this.isVisible(dialog)) continue;
        const text = this.normalizeText(dialog.innerText);
        if (
          text.includes("create post") || text.includes("write something") ||
          text.includes("public post") || text.includes("পোস্ট") ||
          text.includes("কিছু লিখুন")
        ) {
          return dialog;
        }
      }
    }
    return null;
  }

  findTextbox(root) {
    const selectors = [
      'div[contenteditable="true"][data-lexical-editor="true"]',
      'div[role="textbox"][contenteditable="true"]',
      'div[aria-label*="Write"][contenteditable="true"]',
      'div[contenteditable="true"][data-lexical-text="true"]'
    ];
    
    for (const sel of selectors) {
      const box = root?.querySelector(sel);
      if (box && this.isVisible(box)) return box;
    }
    
    // Fallback: any visible contenteditable
    return root?.querySelector('div[contenteditable="true"]:not([aria-label*="comment"])');
  }

  findTrigger() {
    const triggerTexts = [
      "write something", "create a public post", "tell members something",
      "কিছু লিখুন", "পাবলিক পোস্ট", "post"
    ];
    
    const allElements = this.pierceShadowDOM();
    for (const t of triggerTexts) {
      for (const el of allElements) {
        if (el.closest('[role="dialog"]')) continue;
        if (!this.isVisible(el)) continue;
        const txt = this.normalizeText(el.innerText || el.getAttribute("aria-label"));
        if (txt.includes(t) && txt.length < 80) return el;
      }
    }
    return null;
  }

  // ─── BULLETPROOF POST BUTTON DETECTION (6 STRATEGIES) ─────────────────────────
  findPostButton(dialog) {
    if (!dialog) return null;

    const BLACKLIST = [
      "add to your post", "add to post", "আপনার পোস্টে যোগ", "photo", "video",
      "feeling", "activity", "check in", "tag people", "background", "gif", "more"
    ];

    const allBtns = Array.from(dialog.querySelectorAll('div[role="button"], button, [role="button"]'));
    const dialogRect = dialog.getBoundingClientRect();

    const isBlacklisted = (el) => BLACKLIST.some(b => 
      this.normalizeText(el.innerText || el.getAttribute("aria-label")).includes(b)
    );

    const isEnabled = (b) => this.isVisible(b) && 
      b.getAttribute("aria-disabled") !== "true" && 
      !b.disabled;

    const candidates = allBtns.filter(b => isEnabled(b) && !isBlacklisted(b));

    // 🎯 STRATEGY 1: BLUE BACKGROUND (FB signature)
    const blueBtn = candidates.find(b => {
      const style = window.getComputedStyle(b);
      const bg = style.backgroundColor;
      const rgb = bg.match(/\d+/g)?.map(Number);
      return rgb && rgb[2] > 150 && rgb[2] > rgb[0] + 50 && rgb[2] > rgb[1] + 30;
    });
    if (blueBtn) {
      console.log(`[Blast ${VERSION}] 🟦 POST BTN #1 BLUE:`, blueBtn.innerText?.trim());
      return blueBtn;
    }

    // 🎯 STRATEGY 2: EXACT "POST" TEXT
    const POST_LABELS = ["post", "পোস্ট করুন", "পোস্ট", "publish", "postar"];
    const textBtn = candidates.find(b => 
      POST_LABELS.some(kw => 
        this.normalizeText(b.innerText || b.getAttribute("aria-label")) === kw
      )
    );
    if (textBtn) {
      console.log(`[Blast ${VERSION}] 📝 POST BTN #2 TEXT:`, textBtn.innerText?.trim());
      return textBtn;
    }

    // 🎯 STRATEGY 3: BOTTOM-RIGHT POSITION
    const bottomRight = candidates.filter(b => {
      const r = b.getBoundingClientRect();
      const relBottom = (r.bottom - dialogRect.top) / dialogRect.height;
      const relRight = (r.right - dialogRect.left) / dialogRect.width;
      return relBottom > 0.7 && relRight > 0.5 && r.width > 50;
    });
    if (bottomRight.length) {
      const btn = bottomRight.sort((a,b) => 
        b.getBoundingClientRect().right - a.getBoundingClientRect().right
      )[0];
      console.log(`[Blast ${VERSION}] 📍 POST BTN #3 BOTTOM-RIGHT:`, btn.innerText?.trim());
      return btn;
    }

    // 🎯 STRATEGY 4: LARGEST ENABLED BUTTON
    const largest = candidates.filter(b => {
      const r = b.getBoundingClientRect();
      return r.width >= 60 && r.height >= 28;
    });
    if (largest.length) {
      const btn = largest.sort((a,b) => 
        (b.getBoundingClientRect().width * b.getBoundingClientRect().height) - 
        (a.getBoundingClientRect().width * a.getBoundingClientRect().height)
      )[0];
      console.log(`[Blast ${VERSION}] 📏 POST BTN #4 LARGEST:`, btn.innerText?.trim());
      return btn;
    }

    // 🎯 STRATEGY 5: PRIMARY ACTION BUTTON (no secondary styling)
    const primary = candidates.find(b => {
      const style = window.getComputedStyle(b);
      return style.backgroundColor !== "transparent" && 
             style.backgroundColor !== "rgba(0, 0, 0, 0)" &&
             !style.color.includes("rgb(5, 188, 156)"); // Avoid green secondary
    });
    if (primary) {
      console.log(`[Blast ${VERSION}] ⭐ POST BTN #5 PRIMARY:`, primary.innerText?.trim());
      return primary;
    }

    // 🎯 STRATEGY 6: LAST ENABLED BUTTON (fallback)
    if (candidates.length) {
      const btn = candidates[candidates.length - 1];
      console.log(`[Blast ${VERSION}] 🔄 POST BTN #6 FALLBACK:`, btn.innerText?.trim());
      return btn;
    }

    // DEBUG: Show all buttons
    console.table(allBtns.map(b => ({
      text: b.innerText?.trim().slice(0,20),
      ariaLabel: b.getAttribute("aria-label")?.slice(0,20),
      visible: this.isVisible(b),
      disabled: b.getAttribute("aria-disabled"),
      bgColor: window.getComputedStyle(b).backgroundColor,
      size: `${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)}`
    })));

    return null;
  }

  async executePaste(box, text) {
    this.reactClick(box);
    await this.sleep(600);
    box.focus();
    box.click();
    await this.sleep(400);

    // Clear existing content
    document.execCommand("selectAll");
    document.execCommand("delete");
    await this.sleep(200);

    // Human-like typing
    for (let i = 0; i < text.length; i++) {
      document.execCommand("insertText", false, text[i]);
      await this.sleep(text[i] === " " ? 40 : 12 + Math.random() * 15);
    }

    await this.sleep(1000);
    this.updateStatus("✅ Content pasted & synced");
  }

  async executeUnlock(box) {
    box.focus();
    document.execCommand("insertText", " ");
    box.dispatchEvent(new InputEvent("input", {bubbles: true}));
    await this.sleep(500);
    document.execCommand("delete");
    box.dispatchEvent(new InputEvent("input", {bubbles: true}));
    await this.sleep(500);
  }

  // ─── ENHANCED MAIN LOOP ───────────────────────────────────────────────────────
  async runStepByStep() {
    if (this.isBusy || this.hasCompleted) return;
    this.isBusy = true;
    this.simulateTabActive();

    try {
      const data = await chrome.storage.local.get([
        "autoPasteActive", "activeCaption", "autoPostEnabled", "autoCloseEnabled",
        "activeSessionId", "sessionExpiresAt"
      ]);

      if (!data.autoPasteActive || (data.sessionExpiresAt && Date.now() > data.sessionExpiresAt)) {
        this.stop();
        return;
      }

      this.sessionKey = `fb-blast-done:${data.activeSessionId}`;
      if (sessionStorage.getItem(this.sessionKey) === "done") {
        this.hasCompleted = true;
        this.stop();
        return;
      }

      // MAIN STATE MACHINE
      switch (this.currentState) {
        case STATE.IDLE:
          this.currentState = STATE.WAITING_FOR_FEED;
          this.updateStatus("🚀 Initializing...");
          break;

        case STATE.WAITING_FOR_FEED:
          const trigger = this.findTrigger();
          if (trigger) {
            this.currentState = STATE.OPENING_MODAL;
            this.updateStatus("📝 Found trigger, opening modal...");
            this.ultimateReactClick(trigger);
          } else {
            this.updateStatus("⏳ Waiting for 'Write something'...");
          }
          break;

        case STATE.OPENING_MODAL:
          const dialog = this.getPostDialog();
          if (dialog) {
            this.currentState = STATE.PASTING_CAPTION;
            this.updateStatus("✅ Modal ready, finding textbox...");
          } else {
            this.updateStatus("⏳ Waiting for modal...");
          }
          break;

        case STATE.PASTING_CAPTION:
          const activeDialog = this.getPostDialog();
          if (!activeDialog) {
            this.currentState = STATE.OPENING_MODAL;
            return;
          }
          const textbox = this.findTextbox(activeDialog);
          if (textbox) {
            await this.executePaste(textbox, data.activeCaption);
            this.currentState = STATE.UNLOCKING_POST;
          } else {
            this.updateStatus("🔍 Hunting textbox...");
          }
          break;

        case STATE.UNLOCKING_POST:
          const postBox = this.findTextbox(this.getPostDialog());
          if (postBox) {
            await this.executeUnlock(postBox);
            this.currentState = STATE.HUMAN_REVIEW;
            this.reviewStartTime = Date.now();
            this.reviewDuration = 2000 + Math.random() * 1500;
          }
          break;

        case STATE.HUMAN_REVIEW:
          const reviewElapsed = Date.now() - this.reviewStartTime;
          if (reviewElapsed >= this.reviewDuration) {
            this.currentState = STATE.CLICKING_POST;
            this.clickRetryCount = 0;
            this.updateStatus("🔥 READY → HUNTING POST BUTTON...");
          } else {
            this.updateStatus(`🤖 Human review... ${Math.ceil((this.reviewDuration-reviewElapsed