// extension/content_marketplace.js v2.9
// Facebook Marketplace Vehicle Listing Automation
// State-machine DOM automation for filling vehicle listing forms
//
// FIXES v2.0:
//   1. React-compatible typing via native value setter descriptor override.
//   2. Updated selectors: aria-labelledby traversal, [role="combobox"],
//      [role="spinbutton"] for numeric fields.
//   3. Added missing PENDING_REVIEW state.
//   4. Dropdowns: wait for virtualized listbox, search-first strategy.
//   5. Photo upload: robust hidden input detection + DataTransfer.
//   6. Added waitForReactHydration() so script doesn't run before form exists.

const MP_VERSION = "v2.9";

const MP_STATE = {
  IDLE: "IDLE",
  LOADING_PAGE: "LOADING_PAGE",
  FILLING_VEHICLE_TYPE: "FILLING_VEHICLE_TYPE",
  UPLOADING_PHOTOS: "UPLOADING_PHOTOS",
  SETTING_LOCATION: "SETTING_LOCATION",
  FILLING_YEAR: "FILLING_YEAR",
  FILLING_MAKE: "FILLING_MAKE",
  FILLING_MODEL: "FILLING_MODEL",
  FILLING_MILEAGE: "FILLING_MILEAGE",
  FILLING_BODY_STYLE: "FILLING_BODY_STYLE",
  FILLING_CONDITION: "FILLING_CONDITION",
  FILLING_PRICE: "FILLING_PRICE",
  FILLING_FUEL_TYPE: "FILLING_FUEL_TYPE",
  FILLING_TRANSMISSION: "FILLING_TRANSMISSION",
  FILLING_DESCRIPTION: "FILLING_DESCRIPTION",
  VERIFYING_FIELDS: "VERIFYING_FIELDS",
  REVIEWING: "REVIEWING",
  PENDING_REVIEW: "PENDING_REVIEW",
  PUBLISHING: "PUBLISHING",
  CAPTURING_RESULT: "CAPTURING_RESULT",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
};

class MarketplaceVehicleLister {
  constructor() {
    this.overlay = null;
    this.isRunning = false;
    this.isBusy = false;
    this.hasCompleted = false;
    this.currentState = MP_STATE.IDLE;
    this.watchTimer = null;
    this.observer = null;
    this.sessionKey = null;
    this.lastStatus = "";
    this.vehicleData = null;
    this.fieldResults = { dropdown_fields: {}, input_fields: {}, detected_fields: {}, automation_log: [] };
    this.completedFields = {};
    this.retryCount = 0;
    this.maxRetries = 20;
    this.detailsReentryAttempts = 0;
    this.maxDetailsReentryAttempts = 3;
    this.fieldRetryCounts = {};
    this.maxFieldRetryAttempts = 4;
    this.submitAttemptCount = 0;
    this.publishAttemptCount = 0;
    this.formReviewRepairAttempts = 0;
    this.maxFormReviewRepairAttempts = 3;
    this.lastFormReviewSummary = null;
    // Compatibility shim for stale builds that call this.set.fieldresult(...)
    this.set = this.set || {};
    if (typeof this.set.fieldresult !== "function") {
      this.set.fieldresult = (...args) => this.setFieldResult(...args);
    }
    this.initOverlay();
  }

  initOverlay() {
    if (document.getElementById("mp-status-overlay")) {
      this.overlay = document.getElementById("mp-status-overlay");
      return;
    }
    this.overlay = document.createElement("div");
    this.overlay.id = "mp-status-overlay";
    this.overlay.style.cssText = `
      position: fixed; top: 20px; right: 20px; z-index: 9999999;
      background: #111; color: #0f0; padding: 15px 20px;
      border: 2px solid #0f0; font-family: 'Courier New', monospace;
      font-size: 14px; border-radius: 8px; font-weight: bold;
      pointer-events: none; box-shadow: 0 0 20px rgba(0,255,0,0.3);
      min-width: 380px; max-width: 450px;
    `;
    this.overlay.innerHTML = "MARKETPLACE BOT: INITIALIZING...";
    document.documentElement.appendChild(this.overlay);
  }

  updateStatus(msg, isError = false) {
    if (!this.overlay || this.lastStatus === msg) return;
    this.lastStatus = msg;
    this.overlay.innerHTML = `
      <div style="font-size:10px;color:#888;margin-bottom:5px;">FB MARKETPLACE ${MP_VERSION}</div>
      <div>STATE: ${this.currentState}</div>
      <div style="color:${isError ? "#f44" : "#0f0"};margin-top:5px;">> ${msg}</div>
    `;
    this.overlay.style.borderColor = isError ? "#f44" : "#0f0";
    console.log(`[Marketplace ${MP_VERSION}] ${this.currentState} -> ${msg}`);
  }

  sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  isExtensionContextAlive() {
    try {
      return Boolean(chrome?.runtime?.id);
    } catch (_) {
      return false;
    }
  }

  async getStorageLocal(keys, fallback = {}) {
    if (!this.isExtensionContextAlive() || !chrome?.storage?.local) return fallback;
    try {
      const maybePromise = chrome.storage.local.get(keys);
      if (maybePromise && typeof maybePromise.then === "function") {
        const data = await maybePromise;
        return data || fallback;
      }
    } catch (e) {
      if (String(e?.message || "").toLowerCase().includes("context invalidated")) return fallback;
    }
    return await new Promise((resolve) => {
      try {
        chrome.storage.local.get(keys, (data) => {
          if (chrome.runtime?.lastError) return resolve(fallback);
          resolve(data || fallback);
        });
      } catch (_) {
        resolve(fallback);
      }
    });
  }

  normalizeText(val) {
    return (val || "").replace(/\s+/g, " ").trim().toLowerCase();
  }

  normalizePriceValue(value) {
    if (value === null || value === undefined || value === "") return "";
    const raw = String(value).toLowerCase();
    const numeric = Number(raw.replace(/[^\d.]/g, ""));
    if (!Number.isFinite(numeric)) return "";
    if (/\b(?:lac|lakh)\b/.test(raw)) return String(Math.round(numeric * 100000));
    if (/\b(?:crore)\b/.test(raw)) return String(Math.round(numeric * 10000000));
    return String(Math.round(numeric));
  }

  normalizeIntegerValue(value) {
    if (value === null || value === undefined || value === "") return "";
    const numeric = Number(String(value).replace(/[^\d]/g, ""));
    if (!Number.isFinite(numeric)) return "";
    return String(Math.max(0, Math.round(numeric)));
  }

  firstValue(...values) {
    for (const value of values) {
      if (value !== undefined && value !== null && String(value).trim() !== "") {
        return String(value).trim();
      }
    }
    return "";
  }

  getMarketplaceValue(fieldName, fallback = "") {
    return this.firstValue(this.vehicleData?.[fieldName], fallback);
  }

  getVehicleTextBlob() {
    return [
      this.vehicleData?.title,
      this.vehicleData?.marketplace_title,
      this.vehicleData?.description,
      this.vehicleData?.marketplace_copy,
      this.vehicleData?.content,
      this.vehicleData?.content_post,
    ].filter(Boolean).join("\n");
  }

  getVehicleTypeValue() {
    return "Car/Van";
  }

  getLocationValue() {
    return "Dhaka, Bangladesh";
  }

  getMileageValue() {
    const extracted = this.extractMileageFromText(this.getVehicleTextBlob());
    const direct = this.firstValue(this.vehicleData?.mileage, this.vehicleData?.odometer);
    const preferred = direct === "0" && extracted ? extracted : this.firstValue(direct, extracted, "0");
    return this.normalizeIntegerValue(preferred) || "0";
  }

  getPriceValue() {
    return this.normalizePriceValue(this.firstValue(
      this.vehicleData?.price,
      this.vehicleData?.asking_price,
      this.vehicleData?.marketplace_price,
      this.extractPriceFromText(this.getVehicleTextBlob())
    ));
  }

  getBodyStyleValue() {
    return "Small car";
  }

  getConditionValue() {
    return "Excellent";
  }

  getFuelTypeValue() {
    const direct = this.firstValue(this.vehicleData?.fuel_type, this.vehicleData?.fuel, this.vehicleData?.marketplace_fuel_type);
    if (direct) return direct;
    
    // Fallback: extract from description/text if direct field fails
    const text = this.getVehicleTextBlob().toLowerCase();
    if (text.includes("petrol") || text.includes("octane")) return "Petrol";
    if (text.includes("diesel")) return "Diesel";
    if (text.includes("cng") || text.includes("gas")) return "CNG";
    if (text.includes("hybrid") || text.includes("electric") || text.includes("ev")) return "Hybrid";
    
    return "Petrol"; // Default
  }

  getTransmissionValue() {
    return "Automatic transmission";
  }

  extractMileageFromText(rawText) {
    const text = String(rawText || "");
    const rateContext = /(?:km|kms|kilometers?|kilometres?|miles?|mi)\s*(?:\/|per)\s*(?:h|hr|hour|l|liter|litre)|(?:kmph|kph|mph|km\s*\/\s*h|km\s*\/\s*l|mile\s*\/\s*l)/i;
    const patterns = [
      /\b(?:mileage|milage|odometer|driven|run)\s*(?:[:=\-]|is)?\s*([0-9][0-9,.\s]{0,12})\s*(?:km|kms|kilometers?|kilometres?|miles?|mi)\b/gi,
      /\b([0-9][0-9,.\s]{2,12})\s*(?:km|kms|kilometers?|kilometres?|miles?|mi)\b(?!\s*(?:\/|per)\s*(?:h|hr|hour|l|liter|litre))/gi,
    ];
    for (const pattern of patterns) {
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(text))) {
        const context = text.slice(match.index, match.index + match[0].length + 20);
        if (rateContext.test(context)) continue;
        const digits = String(match[1] || "").replace(/[^\d]/g, "");
        if (!digits) continue;
        const numeric = Number(digits);
        if (Number.isFinite(numeric) && (numeric >= 100 || /mileage|odometer/i.test(context))) {
          return String(Math.round(numeric));
        }
      }
    }
    return "";
  }

  extractPriceFromText(rawText) {
    const text = String(rawText || "");
    const mileageContext = /(?:mileage|odometer|driven|run|km|kms|kilometers?|miles?|mi)\b/i;
    const patterns = [
      /\b(?:price|asking price|asking|ask|tk|bdt|usd)\s*(?:[:=\-]|is)?\s*(?:\u09f3|\$)?\s*([0-9][0-9,.\s]{1,}\s*(?:lac|lakh|crore)?)/gi,
      /(?:\u09f3|\$)\s*([0-9][0-9,.\s]{2,})/g,
      /\b([0-9]+(?:\.[0-9]+)?)\s*(?:lac|lakh|crore)\b/gi,
    ];
    for (const pattern of patterns) {
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(text))) {
        const context = text.slice(Math.max(0, match.index - 24), match.index + match[0].length + 24);
        if (mileageContext.test(context) && !/\b(?:price|asking|ask|tk|bdt|usd)\b/i.test(context)) continue;
        const normalized = this.normalizePriceValue(match[1]);
        const numeric = Number(normalized);
        if (!Number.isFinite(numeric) || numeric <= 0) continue;
        if (numeric >= 1900 && numeric <= 2099 && !/\b(?:price|asking|ask|tk|bdt|usd)\b/i.test(context)) continue;
        return normalized;
      }
    }
    return "";
  }

  dropdownCandidates(fieldName, primaryValue) {
    const primary = this.firstValue(primaryValue);
    const lower = primary.toLowerCase();
    const candidates = [];
    const add = (value) => {
      const text = this.firstValue(value);
      if (text && !candidates.some((item) => item.toLowerCase() === text.toLowerCase())) {
        candidates.push(text);
      }
    };

    add(primary);

    if (fieldName === "vehicle_type") {
      ["Car/Van", "Car / Van", "Car", "Cars & trucks"].forEach(add);
    } else if (fieldName === "body_style") {
      ["Small car", "Small Car", "Compact", "Hatchback", "Sedan"].forEach(add);
    } else if (fieldName === "condition") {
      ["Excellent", "Like new", "Good"].forEach(add);
    } else if (fieldName === "fuel_type") {
      if (lower.includes("octane") || lower.includes("petrol") || lower.includes("gasoline")) {
        ["Octane", "Petrol", "Gasoline"].forEach(add);
      } else if (lower.includes("diesel")) {
        ["Diesel"].forEach(add);
      } else if (lower.includes("hybrid")) {
        ["Hybrid"].forEach(add);
      } else if (lower.includes("electric")) {
        ["Electric"].forEach(add);
      }
    } else if (fieldName === "transmission") {
      ["Automatic transmission", "Automatic", "Auto"].forEach(add);
    }

    return candidates;
  }

  async ensureDropdownCandidateSelection(labels, fieldName, primaryValue, attempts = 3) {
    const candidates = this.dropdownCandidates(fieldName, primaryValue);
    for (const candidate of candidates) {
      const ok = await this.ensureAnyDropdownSelection(labels, candidate, attempts, fieldName);
      if (ok) return { ok: true, value: candidate };
    }
    return { ok: false, value: candidates[0] || String(primaryValue || "") };
  }

  isVehicleCreatePage() {
    return window.location.href.includes("facebook.com/marketplace/create/vehicle");
  }

  ensureVehicleCreatePage() {
    if (this.isVehicleCreatePage()) return true;
    this.updateStatus("Redirected away from vehicle create form. Returning...", true);
    window.location.replace("https://www.facebook.com/marketplace/create/vehicle/");
    this.stop();
    return false;
  }

  async retryFieldState(state, key, message) {
    const nextCount = (this.fieldRetryCounts[key] || 0) + 1;
    this.fieldRetryCounts[key] = nextCount;
    if (nextCount > this.maxFieldRetryAttempts) {
      const nextState = this.nextStateAfterField(key);
      this.appendAutomationLog("field_skip", key, { reason: "max_retries", from_state: state, next_state: nextState });
      this.setFieldResult("input", key, false, "max_retries_skipped");
      this.clearFieldRetry(key);
      await this.closeOpenDropdowns();
      if (nextState) {
        this.currentState = nextState;
        this.updateStatus(`${key} skipped after max retries. Moving forward...`, true);
      }
      return false;
    }
    window.scrollBy(0, 350);
    await this.sleep(1200);
    this.currentState = state;
    this.updateStatus(`${message} Retry ${nextCount}/${this.maxFieldRetryAttempts}...`);
    return true;
  }

  clearFieldRetry(key) {
    delete this.fieldRetryCounts[key];
  }

  nextStateAfterField(key) {
    return {
      vehicle_type: MP_STATE.UPLOADING_PHOTOS,
      add_photos: MP_STATE.SETTING_LOCATION,
      location: MP_STATE.FILLING_YEAR,
      year: MP_STATE.FILLING_MAKE,
      make: MP_STATE.FILLING_MODEL,
      model: MP_STATE.FILLING_MILEAGE,
      mileage: MP_STATE.FILLING_BODY_STYLE,
      body_style: MP_STATE.FILLING_CONDITION,
      condition: MP_STATE.FILLING_PRICE,
      price: MP_STATE.FILLING_FUEL_TYPE,
      fuel_type: MP_STATE.FILLING_TRANSMISSION,
      transmission: MP_STATE.FILLING_DESCRIPTION,
      description: MP_STATE.REVIEWING,
    }[key] || null;
  }

  markFieldComplete(fieldName) {
    if (!fieldName) return;
    this.completedFields[fieldName] = true;
    this.clearFieldRetry(fieldName);
    this.appendAutomationLog("field_complete", fieldName);
  }

  isFieldComplete(fieldName) {
    return Boolean(this.completedFields[fieldName]);
  }

  async advancePastCompleted(fieldName, nextState) {
    if (!this.isFieldComplete(fieldName)) return false;
    this.currentState = nextState || this.nextStateAfterField(fieldName) || this.currentState;
    this.updateStatus(`${fieldName} already completed. Moving forward...`);
    await this.closeOpenDropdowns();
    return true;
  }

  async failForwardField(fieldName, detail = "fill_failed", kind = "input") {
    const nextState = this.nextStateAfterField(fieldName);
    this.setFieldResult(kind, fieldName, false, detail);
    this.appendAutomationLog("field_fail_forward", fieldName, { detail, next_state: nextState });
    this.markFieldComplete(fieldName);
    await this.closeOpenDropdowns();
    if (nextState) {
      this.currentState = nextState;
      this.updateStatus(`${fieldName} not confirmed. Moving to next field...`, true);
    }
  }

  async closeOpenDropdowns() {
    for (let i = 0; i < 3; i++) {
      try {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
      } catch (_) {}
      try {
        if (document.activeElement && typeof document.activeElement.blur === "function") {
          document.activeElement.blur();
        }
      } catch (_) {}
      try {
        document.body.click();
      } catch (_) {}
      await this.sleep(120);
    }
  }

  maskFieldValue(value) {
    const text = String(value ?? "");
    if (text.length <= 80) return text;
    return `${text.slice(0, 77)}...`;
  }

  appendAutomationLog(event, fieldName, payload = {}) {
    const entry = {
      at: new Date().toISOString(),
      state: this.currentState,
      event,
      field: fieldName,
      ...payload,
    };
    this.fieldResults.automation_log.push(entry);
    console.log(`[MP][TRACE] ${event} field=${fieldName}`, entry);
    return entry;
  }

  isVisible(el) {
    if (!el) return false;
    const s = window.getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0;
  }

  isFacebookSearchElement(el) {
    if (!el) return false;
    const text = this.normalizeText([
      el.getAttribute?.("aria-label"),
      el.getAttribute?.("placeholder"),
      el.getAttribute?.("name"),
      el.getAttribute?.("role"),
      el.getAttribute?.("type"),
    ].filter(Boolean).join(" "));
    return text.includes("search") || Boolean(el.closest?.('[role="search"], form[role="search"]'));
  }

  isFieldCandidate(el) {
    return Boolean(el && this.isVisible(el) && !this.isFacebookSearchElement(el) && !el.closest?.("a[href]"));
  }

  isDropdownTrigger(el) {
    if (!this.isFieldCandidate(el)) return false;
    const role = el.getAttribute("role");
    if (role === "combobox") return true;
    if (role !== "button") return false;
    return Boolean(
      el.getAttribute("aria-haspopup") ||
      el.hasAttribute("aria-expanded") ||
      el.getAttribute("aria-controls")
    );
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

  // ═══════════════════════════════════════════════════════════════
  // REACT-COMPATIBLE VALUE SETTER
  // ═══════════════════════════════════════════════════════════════

  /**
   * Sets an input's value in a way React's synthetic event system notices.
   * We grab the native HTMLInputElement value setter and call it directly,
   * bypassing React's _valueTracker, then dispatch an input event.
   */
  setReactInputValue(element, value) {
    if (!element) return;
    const text = String(value ?? "");
    
    // 1. Force value property via prototype setter directly
    try {
        const proto = element instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        const nativeSetter = Object.getOwnPropertyDescriptor(proto, "value").set;
        nativeSetter.call(element, text);
    } catch (e) {
        element.value = text;
    }

    try {
      if (element._valueTracker) {
        element._valueTracker.setValue("");
      }
    } catch (_) {}

    try {
      element.dispatchEvent(new InputEvent("beforeinput", { bubbles: true, composed: true, inputType: "insertText", data: text }));
      element.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: "insertText", data: text }));
    } catch (_) {
      element.dispatchEvent(new Event("input", { bubbles: true }));
    }
    
    // 2. Dispatch comprehensive event sequence
    const events = ["keydown", "keypress", "keyup", "input", "change"];
    events.forEach(e => {
        element.dispatchEvent(new Event(e, { bubbles: true, cancelable: true }));
    });
    
    // 3. Force React internal state update via 'value' property descriptor
    try {
        Object.getOwnPropertyDescriptor(element, "value")?.set?.call(element, text);
        element.dispatchEvent(new Event("input", { bubbles: true }));
    } catch (_) {}
  }

  // ═══════════════════════════════════════════════════════════════
  // FIELD FINDERS (aria-labelledby + role-based)
  // ═══════════════════════════════════════════════════════════════

  findElement(selectors) {
    for (const sel of selectors) {
      try {
        const el = document.querySelector(sel);
        if (this.isFieldCandidate(el)) return el;
      } catch (e) {}
    }
    return null;
  }

  /**
   * Find an input/textarea/contenteditable by its associated label text.
   * Facebook uses aria-labelledby pointing to a label id.
   */
  findByLabelText(labelText) {
    const labels = Array.from(document.querySelectorAll("label, span, div"));
    const wanted = this.normalizeText(labelText);
    const usableLabels = labels.filter((el) => {
      const text = this.normalizeText(el.innerText);
      return text && text.length <= Math.max(40, wanted.length + 24) && !this.isFacebookSearchElement(el);
    });
    const label = usableLabels.find(el => this.normalizeText(el.innerText) === wanted)
      || usableLabels.find(el => this.normalizeText(el.innerText).includes(wanted));
    if (!label) return null;

    // Strategy 1: aria-labelledby on input points to this label's id
    if (label.id) {
      const input = document.querySelector(`[aria-labelledby="${label.id}"]`);
      if (this.isFieldCandidate(input)) return input;
    }

    // Strategy 2: input inside same parent
    let parent = label.parentElement;
    for (let i = 0; i < 4 && parent; i++) {
      const input = parent.querySelector('input, textarea, [contenteditable="true"]');
      if (this.isFieldCandidate(input)) return input;
      parent = parent.parentElement;
    }

    // Strategy 3: next sibling
    let sibling = label.nextElementSibling;
    if (this.isFieldCandidate(sibling) && (sibling.tagName === "INPUT" || sibling.tagName === "TEXTAREA" || sibling.getAttribute("contenteditable") === "true")) {
      return sibling;
    }

    return null;
  }

  async findElementRobust(selectors, timeout = 10000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      for (const sel of selectors) {
        const el = document.querySelector(sel);
        if (el && this.isVisible(el)) return el;
      }
      await this.sleep(500);
    }
    return null;
  }

  async waitForElement(selectors, timeout = 10000, interval = 250) {
    const selectorList = Array.isArray(selectors) ? selectors : [selectors];
    const start = Date.now();
    while (Date.now() - start < timeout) {
      for (const sel of selectorList) {
        try {
          const matches = Array.from(document.querySelectorAll(sel));
          const visible = matches.find((el) => this.isVisible(el));
          if (visible) return visible;
        } catch (_) {}
      }
      await this.sleep(interval);
    }
    return null;
  }

  findTitleInput() {
    const el = this.findElement([
      'input[placeholder*="Title" i]',
      'input[name="title"]',
      'input[aria-label*="title" i]',
      'input[id*="title" i]',
    ]) || this.findByLabelText("Title") || this.findByLabelText("Listing title");
    this.logFieldDetection("title", !!el, el ? "selector_or_label" : "");
    return el;
  }

  findPriceInput() {
    const el = this.findNumberInputByContext("price", ["Price", "Asking price", "Amount", "Cost", "Listing price"])
      || this.findInputByOrder("price")
      || this.findElement([
      'input[placeholder*="Price" i]',
      'input[name="price"]',
      'input[aria-label*="price" i]',
      'input[id*="price" i]',
    ]);
    this.logFieldDetection("price", !!el, el ? "context_selector_or_order" : "");
    return el;
  }

  findDescriptionBox() {
    let el = this.findEditableNearLabel("description", ["Description", "Describe", "Describe the item", "Vehicle description"], (el) => this.isDescriptionField(el))
      || this.findByLabelText("Description")
      || this.findElement([
        'div[contenteditable="true"][aria-label*="description" i]',
        'div[role="textbox"][aria-label*="description" i]',
        '[contenteditable="true"][aria-label*="description" i]',
        'input[aria-label*="description" i]',
        'input[placeholder*="Description" i]',
        'input[placeholder*="Describe" i]',
        'textarea[placeholder*="Description" i]',
        'textarea[placeholder*="Describe" i]',
        'div[role="textbox"][contenteditable="true"]',
        '[role="textbox"][contenteditable="true"]',
        'textarea[name="description"]',
        'textarea[id*="description" i]',
        'textarea',
      ])
      || this.findDescriptionByOrder();
    if (el && !this.isDescriptionField(el)) {
      this.appendAutomationLog("description_candidate_rejected", "description", {
        tag: el.tagName,
        role: el.getAttribute?.("role") || "",
        identity: this.fieldIdentityText(el),
      });
      el = this.findDescriptionByOrder();
    }
    this.logFieldDetection("description", !!el, el ? "selector_or_label" : "");
    return el;
  }

  findMileageInput() {
    const el = this.findNumberInputByContext("mileage", ["Mileage", "Milage", "Odometer", "Odometer reading", "Kilometers", "Kilometres", "Kilometres driven", "Miles"])
      || this.findInputByOrder("mileage")
      || this.findElement([
      'input[placeholder*="Mileage" i]',
      'input[placeholder*="Odometer" i]',
      'input[name="mileage"]',
      'input[name="odometer"]',
      'input[aria-label*="mileage" i]',
      'input[aria-label*="odometer" i]',
      'input[id*="mileage" i]',
      'input[id*="odometer" i]',
    ]);
    this.logFieldDetection("mileage", !!el, el ? "context_selector_or_order" : "");
    return el;
  }

  findColorInput() {
    return this.findElement([
      'input[placeholder*="Color" i]',
      'input[name="color"]',
      'input[aria-label*="color" i]',
    ]) || this.findByLabelText("Color") || this.findByLabelText("Exterior Color");
  }

  findLocationInput() {
    const el = this.findElement([
      'input[placeholder*="Location" i]',
      'textarea[placeholder*="Location" i]',
      'input[aria-label*="location" i]',
      'textarea[aria-label*="location" i]',
      'input[name="location"]',
      'textarea[name="location"]',
      'input[id*="location" i]',
      'textarea[id*="location" i]',
      'input[placeholder*="City" i]',
      'textarea[placeholder*="City" i]',
    ]) || this.findByLabelText("Location") || this.findByLabelText("City");
    this.logFieldDetection("location", !!el, el ? "selector_or_label" : "");
    return el;
  }

  findBodyStyleDropdown() {
    return this.findDropdown("Body style", "body_style")
      || this.findDropdown("Body Style", "body_style")
      || this.findDropdown("Body type", "body_style")
      || this.findDropdown("Body Type", "body_style");
  }

  findConditionDropdown() {
    return this.findDropdown("Condition", "condition") || this.findDropdown("Vehicle condition", "condition");
  }

  findFuelTypeDropdown() {
    return this.findDropdown("Fuel Type", "fuel_type") || this.findDropdown("Fuel type", "fuel_type") || this.findDropdown("Fuel", "fuel_type");
  }

  findTransmissionDropdown() {
    return this.findDropdown("Transmission", "transmission") || this.findDropdown("Transmission type", "transmission");
  }

  findPhotoInput() {
    const candidates = Array.from(document.querySelectorAll('input[type="file"]'));
    const el = candidates.find((input) => {
      const accept = String(input.getAttribute("accept") || "").toLowerCase();
      return accept.includes("image") || accept.includes("jpeg") || accept.includes("jpg") || accept.includes("png");
    }) || candidates[0] || null;
    this.logFieldDetection("add_photos", !!el, el ? `file_input accept=${el.getAttribute("accept") || ""}` : "");
    return el;
  }

  findAddPhotosButton() {
    const candidates = Array.from(document.querySelectorAll('div[role="button"], button, label, [aria-label]'));
    return candidates.find((el) => {
      if (!this.isVisible(el) || this.isFacebookSearchElement(el)) return false;
      const text = this.normalizeText(`${el.getAttribute("aria-label") || ""} ${el.innerText || ""}`);
      return text.includes("add photos") || text.includes("add photo") || text === "photos" || text.includes("photo");
    }) || null;
  }

  normalizeImageUrls(data) {
    const splitUrls = (value) => {
      if (Array.isArray(value)) return value;
      if (typeof value === "string") return value.split(/[\n,]+/);
      return value ? [value] : [];
    };
    const sources = [
      ...splitUrls(data?.image_urls),
      ...splitUrls(data?.images),
      ...splitUrls(data?.photo_urls),
      data?.image_url,
      data?.image,
      data?.primary_image_url,
    ];
    return [...new Set(
      sources
        .filter(Boolean)
        .map((u) => String(u).trim())
        .filter((u) => /^https?:\/\//i.test(u))
    )];
  }

  stripImageUrlsFromText(text, urls = []) {
    let value = String(text || "");
    for (const url of this.normalizeImageUrls({ image_urls: urls })) {
      value = value.split(url).join("");
    }
    return value
      .replace(/^\s*image urls?\s*:?\s*$/gim, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  getDescriptionValue() {
    const urls = this.normalizeImageUrls(this.vehicleData);
    const candidates = [
      this.vehicleData?.marketplace_copy,
      this.vehicleData?.description,
      this.vehicleData?.content_post,
      this.vehicleData?.content,
      this.vehicleData?.title,
    ];
    let base = "";
    for (const candidate of candidates) {
      const cleaned = this.stripImageUrlsFromText(candidate, urls);
      if (cleaned.length >= 10) {
        base = cleaned;
        break;
      }
    }
    if (!base) base = this.firstValue(this.vehicleData?.title, this.vehicleData?.description);
    const missingUrls = urls.filter((url) => !base.includes(url));
    return [base, missingUrls.join("\n")].filter(Boolean).join("\n\n").trim();
  }

  /**
   * Find a dropdown/combobox trigger by its label text.
   * Facebook Marketplace uses div[role="combobox"] or div[role="button"]
   * with aria-labelledby pointing to the label.
   */
  dropdownOrderIndex(fieldName) {
    return {
      vehicle_type: 0,
      year: 1,
      body_style: 2,
      condition: 3,
      fuel_type: 4,
      transmission: 5,
    }[fieldName];
  }

  inputOrderIndex(fieldName) {
    return {
      location: 0,
      make: 1,
      model: 2,
      mileage: 3,
      price: 4,
    }[fieldName];
  }

  visibleWritableInputs() {
    return Array.from(document.querySelectorAll('input, textarea, [role="spinbutton"], [contenteditable="true"]'))
      .filter((el) => {
        if (!this.isFieldCandidate(el)) return false;
        if (el.tagName === "INPUT") {
          const type = String(el.getAttribute("type") || "text").toLowerCase();
          if (["hidden", "file", "checkbox", "radio", "submit", "button"].includes(type)) return false;
        }
        return !el.closest?.('[role="search"], nav, header');
      })
      .sort((a, b) => {
        const ar = a.getBoundingClientRect();
        const br = b.getBoundingClientRect();
        if (Math.abs(ar.top - br.top) > 8) return ar.top - br.top;
        return ar.left - br.left;
      });
  }

  editableFieldCandidates() {
    return Array.from(document.querySelectorAll('input, textarea, [role="spinbutton"], [role="textbox"], [contenteditable="true"]'))
      .filter((el) => {
        if (!this.isFieldCandidate(el)) return false;
        if (el.tagName === "INPUT") {
          const type = String(el.getAttribute("type") || "text").toLowerCase();
          if (["hidden", "file", "checkbox", "radio", "submit", "button"].includes(type)) return false;
        }
        return !el.closest?.('[role="search"], nav, header');
      });
  }

  fieldIdentityText(el) {
    const parts = [
      el?.getAttribute?.("aria-label"),
      el?.getAttribute?.("placeholder"),
      el?.getAttribute?.("name"),
      el?.getAttribute?.("id"),
      el?.getAttribute?.("autocomplete"),
      el?.getAttribute?.("data-testid"),
    ];
    const labelledBy = String(el?.getAttribute?.("aria-labelledby") || "").trim();
    if (labelledBy) {
      labelledBy.split(/\s+/).forEach((id) => {
        const label = document.getElementById(id);
        if (label) parts.push(label.innerText || label.textContent || "");
      });
    }
    return this.normalizeText(parts.filter(Boolean).join(" "));
  }

  labelElementsFor(labels) {
    const keywords = (Array.isArray(labels) ? labels : [labels])
      .map((label) => this.normalizeText(label))
      .filter(Boolean);
    return Array.from(document.querySelectorAll("label, span, div"))
      .filter((el) => {
        if (!this.isVisible(el) || this.isFacebookSearchElement(el)) return false;
        const text = this.normalizeText(el.innerText || el.textContent || "");
        if (!text || text.length > 90) return false;
        return keywords.some((keyword) => text === keyword || text.includes(keyword));
      })
      .sort((a, b) => {
        const at = this.normalizeText(a.innerText || a.textContent || "");
        const bt = this.normalizeText(b.innerText || b.textContent || "");
        const exactA = keywords.some((keyword) => at === keyword) ? 0 : 1;
        const exactB = keywords.some((keyword) => bt === keyword) ? 0 : 1;
        if (exactA !== exactB) return exactA - exactB;
        return at.length - bt.length;
      });
  }

  findEditableNearLabel(fieldName, labels, predicate = () => true) {
    const labelEls = this.labelElementsFor(labels);
    const editables = this.editableFieldCandidates().filter(predicate);

    for (const label of labelEls) {
      if (label.id) {
        const labelled = editables.find((el) => {
          const ids = String(el.getAttribute?.("aria-labelledby") || "").split(/\s+/);
          return ids.includes(label.id);
        });
        if (labelled) {
          this.appendAutomationLog("field_found_by_labelledby", fieldName, { label: this.normalizeText(label.innerText || "") });
          return labelled;
        }
      }

      let parent = label.parentElement;
      for (let depth = 0; depth < 6 && parent; depth++) {
        const scoped = editables
          .filter((el) => parent.contains(el) && el !== label)
          .map((el) => {
            const lr = label.getBoundingClientRect();
            const er = el.getBoundingClientRect();
            const vertical = Math.abs(er.top - lr.bottom);
            const horizontal = Math.abs(er.left - lr.left);
            return { el, score: vertical * 2 + horizontal + depth * 40 };
          })
          .sort((a, b) => a.score - b.score);
        if (scoped[0] && scoped[0].score < 900) {
          this.appendAutomationLog("field_found_near_label", fieldName, {
            label: this.normalizeText(label.innerText || ""),
            depth,
            score: Math.round(scoped[0].score),
            tag: scoped[0].el.tagName,
            role: scoped[0].el.getAttribute?.("role") || "",
          });
          return scoped[0].el;
        }
        parent = parent.parentElement;
      }
    }
    return null;
  }

  numberFieldContext(el) {
    const parts = [
      el?.getAttribute?.("aria-label"),
      el?.getAttribute?.("placeholder"),
      el?.getAttribute?.("name"),
      el?.getAttribute?.("id"),
      el?.getAttribute?.("autocomplete"),
      el?.getAttribute?.("data-testid"),
    ];

    const labelledBy = String(el?.getAttribute?.("aria-labelledby") || "").trim();
    if (labelledBy) {
      labelledBy.split(/\s+/).forEach((id) => {
        const label = document.getElementById(id);
        if (label) parts.push(label.innerText || label.textContent || "");
      });
    }

    let parent = el?.parentElement;
    for (let i = 0; i < 5 && parent; i++) {
      const text = this.normalizeText(parent.innerText || parent.textContent || "");
      if (text && text.length <= 180) parts.push(text);
      parent = parent.parentElement;
    }

    return this.normalizeText(parts.filter(Boolean).join(" "));
  }

  visibleNumberInputCandidates() {
    return this.editableFieldCandidates().filter((el) => {
      const tag = el.tagName;
      const role = String(el.getAttribute?.("role") || "").toLowerCase();
      const type = String(el.getAttribute?.("type") || "text").toLowerCase();
      const inputMode = String(el.getAttribute?.("inputmode") || "").toLowerCase();
      if (tag === "TEXTAREA" || role === "textbox" || el.isContentEditable || el.getAttribute?.("contenteditable") === "true") return false;
      return role === "spinbutton" || inputMode === "numeric" || inputMode === "decimal" || ["text", "number", "tel", ""].includes(type);
    });
  }

  findNumberInputByContext(fieldName, labels) {
    const keywords = (Array.isArray(labels) ? labels : [labels])
      .map((label) => this.normalizeText(label))
      .filter(Boolean);

    const byVisualLabel = this.findEditableNearLabel(fieldName, labels, (el) => this.visibleNumberInputCandidates().includes(el));
    if (byVisualLabel) {
      console.log(`[MP][NUMBER_CONTEXT] ${fieldName} found near visual label`);
      return byVisualLabel;
    }

    for (const label of keywords) {
      const labelled = this.findByLabelText(label);
      if (labelled && this.visibleNumberInputCandidates().includes(labelled)) {
        console.log(`[MP][NUMBER_CONTEXT] ${fieldName} found by label "${label}"`);
        return labelled;
      }
    }

    const candidates = this.visibleNumberInputCandidates();
    const match = candidates.find((el) => {
      const context = this.numberFieldContext(el);
      return keywords.some((keyword) => context.includes(keyword));
    });
    if (match) {
      console.log(`[MP][NUMBER_CONTEXT] ${fieldName} found by context`, {
        context: this.numberFieldContext(match),
        tag: match.tagName,
        type: match.getAttribute?.("type"),
        aria: match.getAttribute?.("aria-label"),
        placeholder: match.getAttribute?.("placeholder"),
      });
    }
    return match || null;
  }

  findInputByOrder(fieldName) {
    const index = this.inputOrderIndex(fieldName);
    if (index === undefined) return null;
    const inputs = this.visibleWritableInputs();
    const el = inputs[index] || null;
    if (el) {
      console.log(`[MP][ORDER] ${fieldName} using input index ${index}`, {
        tag: el.tagName,
        type: el.getAttribute?.("type"),
        aria: el.getAttribute?.("aria-label"),
        placeholder: el.getAttribute?.("placeholder"),
      });
    }
    return el;
  }

  visibleDescriptionCandidates() {
    return Array.from(document.querySelectorAll('textarea, input, [role="textbox"], [contenteditable="true"]'))
      .filter((el) => {
        if (!this.isFieldCandidate(el)) return false;
        if (this.isFacebookSearchElement(el)) return false;
        if (el.tagName === "INPUT") {
          const type = String(el.getAttribute("type") || "text").toLowerCase();
          if (!["text", "search", ""].includes(type)) return false;
        }
        const text = this.normalizeText([
          el.getAttribute?.("aria-label"),
          el.getAttribute?.("placeholder"),
          el.getAttribute?.("name"),
          el.getAttribute?.("id"),
          el.innerText,
        ].filter(Boolean).join(" "));
        if (text.includes("comment") || text.includes("search")) return false;
        if (el.tagName === "INPUT" && !(text.includes("description") || text.includes("describe"))) return false;
        return true;
      })
      .sort((a, b) => {
        const ar = a.getBoundingClientRect();
        const br = b.getBoundingClientRect();
        if (Math.abs(ar.top - br.top) > 8) return ar.top - br.top;
        return ar.left - br.left;
      });
  }

  findDescriptionByOrder() {
    const candidates = this.visibleDescriptionCandidates();
    const explicit = candidates.find((el) => {
      const text = this.normalizeText([
        el.getAttribute?.("aria-label"),
        el.getAttribute?.("placeholder"),
        el.getAttribute?.("name"),
        el.getAttribute?.("id"),
      ].filter(Boolean).join(" "));
      return text.includes("description") || text.includes("describe");
    });
    const bySize = candidates
      .map((el) => ({ el, rect: el.getBoundingClientRect() }))
      .sort((a, b) => (b.rect.height * b.rect.width) - (a.rect.height * a.rect.width))[0]?.el || null;
    const el = explicit || bySize || candidates[candidates.length - 1] || null;
    if (el) {
      console.log("[MP][ORDER] description using fallback", {
        tag: el.tagName,
        role: el.getAttribute?.("role"),
        aria: el.getAttribute?.("aria-label"),
        placeholder: el.getAttribute?.("placeholder"),
      });
    }
    return el;
  }

  visibleDropdownTriggers() {
    return Array.from(document.querySelectorAll('[role="combobox"], [role="button"]'))
      .filter((el) => this.isDropdownTrigger(el))
      .sort((a, b) => {
        const ar = a.getBoundingClientRect();
        const br = b.getBoundingClientRect();
        if (Math.abs(ar.top - br.top) > 8) return ar.top - br.top;
        return ar.left - br.left;
      });
  }

  findDropdownByOrder(fieldName) {
    const index = this.dropdownOrderIndex(fieldName);
    if (index === undefined) return null;
    return this.visibleDropdownTriggers()[index] || null;
  }

  nearestDropdownToLabel(label, root) {
    if (!label || !root) return null;
    const labelRect = label.getBoundingClientRect();
    const labelCenterY = labelRect.top + labelRect.height / 2;
    const candidates = Array.from(root.querySelectorAll('[role="combobox"], [role="button"][tabindex][aria-haspopup], [role="button"][tabindex][aria-expanded], [role="button"][tabindex][aria-controls]'))
      .filter((el) => this.isDropdownTrigger(el))
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          el,
          distance: Math.abs((rect.top + rect.height / 2) - labelCenterY) + Math.max(0, labelRect.left - rect.left) / 100,
        };
      })
      .sort((a, b) => a.distance - b.distance);
    return candidates[0]?.el || null;
  }

  findDropdown(labelText, fieldName = "") {
    const labels = Array.from(document.querySelectorAll("label, span, div, h2, h3"));
    const wanted = this.normalizeText(labelText);
    const usableLabels = labels.filter((el) => {
      const text = this.normalizeText(el.innerText);
      return text && text.length <= Math.max(50, wanted.length + 28) && !this.isFacebookSearchElement(el);
    });
    const label = usableLabels.find(el => this.normalizeText(el.innerText) === wanted)
      || usableLabels.find(el => this.normalizeText(el.innerText).includes(wanted));

    if (label) {
      // aria-labelledby link
      if (label.id) {
        const combobox = document.querySelector(`[aria-labelledby="${label.id}"][role="combobox"], [aria-labelledby="${label.id}"][role="button"]`);
        if (this.isDropdownTrigger(combobox)) return combobox;
      }

      // Parent traversal
      let parent = label.parentElement;
      for (let i = 0; i < 4 && parent; i++) {
        const nearest = this.nearestDropdownToLabel(label, parent);
        if (nearest) return nearest;
        parent = parent.parentElement;
      }

      // Next sibling
      let sibling = label.nextElementSibling;
      if (this.isDropdownTrigger(sibling) && (sibling.getAttribute("role") === "combobox" || sibling.getAttribute("role") === "button")) {
        return sibling;
      }
    }

    // Fallback: search by aria-label across the page
    const allBtns = Array.from(document.querySelectorAll('[role="combobox"], [role="button"]'));
    const ariaMatch = allBtns.find(btn => {
      const aria = (btn.getAttribute("aria-label") || "").toLowerCase();
      return this.isDropdownTrigger(btn) && aria.includes(labelText.toLowerCase());
    });
    return ariaMatch || this.findDropdownByOrder(fieldName);
  }

  isDisabledButton(btn) {
    if (!btn) return true;
    const ariaDisabled = btn.getAttribute?.("aria-disabled");
    const disabled = btn.disabled || ariaDisabled === "true" || btn.getAttribute?.("disabled") !== null;
    const style = window.getComputedStyle(btn);
    return Boolean(disabled || style.pointerEvents === "none" || Number(style.opacity || "1") < 0.35);
  }

  buttonText(btn) {
    return this.normalizeText([
      btn?.innerText,
      btn?.textContent,
      btn?.getAttribute?.("aria-label"),
      btn?.getAttribute?.("title"),
    ].filter(Boolean).join(" "));
  }

  visibleActionButtons() {
    return Array.from(document.querySelectorAll('div[role="button"], button, a[role="button"]'))
      .filter((btn) => this.isVisible(btn) && !this.isDisabledButton(btn) && !this.isFacebookSearchElement(btn))
      .sort((a, b) => {
        const ar = a.getBoundingClientRect();
        const br = b.getBoundingClientRect();
        if (Math.abs(ar.top - br.top) > 8) return br.top - ar.top;
        return br.left - ar.left;
      });
  }

  findActionButton(matchers) {
    const buttons = this.visibleActionButtons();
    return buttons.find((btn) => {
      const text = this.buttonText(btn);
      if (!text || text.length > 80) return false;
      return matchers.some((matcher) => matcher.test(text));
    }) || null;
  }

  findPublishButton() {
    return this.findActionButton([
      /\bpublish\b/i,
      /\bpost\b/i,
      /\blist\b/i,
      /\bcreate listing\b/i,
      /\bsubmit\b/i,
    ]);
  }

  findSaveDraftButton(root = document) {
    const roots = [root, document].filter(Boolean);
    for (const activeRoot of roots) {
      const buttons = Array.from(activeRoot.querySelectorAll?.('div[role="button"], button, a[role="button"]') || [])
        .filter((btn) => this.isVisible(btn) && !this.isDisabledButton(btn) && !this.isFacebookSearchElement(btn));
      const match = buttons.find((btn) => {
        const text = this.buttonText(btn);
        return /\bsave\s+(?:as\s+)?draft\b/i.test(text)
          || /^draft$/i.test(text)
          || (/^save$/i.test(text) && this.normalizeText(activeRoot.innerText || activeRoot.textContent || "").includes("draft"));
      });
      if (match) return match;
    }
    return null;
  }

  findLimitReachedContainer() {
    const limitTerms = [
      "limit reached",
      "not able to create new listings",
      "limit how often sellers can post",
      "unable to create new listings",
    ];
    const candidates = [
      ...Array.from(document.querySelectorAll('div[role="dialog"], [role="alertdialog"], [role="main"], form, body')),
    ].filter(Boolean);

    return candidates.find((el) => {
      if (el !== document.body && !this.isVisible(el)) return false;
      const text = this.normalizeText(el.innerText || el.textContent || "");
      return limitTerms.some((term) => text.includes(term));
    }) || null;
  }

  hasLimitReachedMessage() {
    return Boolean(this.findLimitReachedContainer());
  }

  findLeaveOrCloseButton(root = document) {
    const buttons = Array.from(root.querySelectorAll?.('div[role="button"], button, a[role="button"]') || [])
      .filter((btn) => this.isVisible(btn) && !this.isDisabledButton(btn) && !this.isFacebookSearchElement(btn));
    return buttons.find((btn) => {
      const text = this.buttonText(btn);
      return /^(?:close|ok|okay|done)$/i.test(text) || /\bclose\b/i.test(text);
    }) || null;
  }

  async saveDraftBecauseLimitReached() {
    const container = this.findLimitReachedContainer();
    if (!container) return { status: "no_limit" };

    this.appendAutomationLog("limit_reached_detected", "marketplace", {
      text: this.maskFieldValue((container.innerText || container.textContent || "").slice(0, 300)),
    });
    this.updateStatus("Limit reached. Saving listing as draft instead of publishing...", true);

    for (let attempt = 1; attempt <= 6; attempt++) {
      const activeContainer = this.findLimitReachedContainer() || document;
      const saveDraftBtn = this.findSaveDraftButton(activeContainer) || this.findSaveDraftButton(document);
      if (saveDraftBtn) {
        this.appendAutomationLog("save_draft_click", "marketplace", {
          attempt,
          text: this.buttonText(saveDraftBtn),
        });
        this.reactClick(saveDraftBtn);
        await this.sleep(4000);
        return { status: "saved_draft", reason: "limit_reached" };
      }

      const closeBtn = this.findLeaveOrCloseButton(activeContainer);
      if (closeBtn && attempt === 1) {
        this.appendAutomationLog("limit_dialog_close_click", "marketplace", {
          text: this.buttonText(closeBtn),
        });
        this.reactClick(closeBtn);
        await this.sleep(2000);
      }

      await this.sleep(1000);
    }

    this.appendAutomationLog("save_draft_unavailable", "marketplace", {
      reason: "limit_reached_but_no_save_draft_button",
    });
    return { status: "draft_unavailable", reason: "limit_reached_no_save_draft_button" };
  }

  findNextButton() {
    return this.findActionButton([
      /^next$/i,
      /\bnext\b/i,
      /\bcontinue\b/i,
      /\breview\b/i,
    ]);
  }

  // ═══════════════════════════════════════════════════════════════
  // FORM ACTIONS
  // ═══════════════════════════════════════════════════════════════
  
  async typeSlowly(element, text, minDelay = 40, maxDelay = 80) {
    if (!element || text === undefined || text === null) return false;
    if (this.isFacebookSearchElement(element)) {
      console.log("[MP][GUARD] Refusing to type into Facebook search input");
      return false;
    }
    element.focus();
    await this.sleep(300);

    // Force value clearing and event chain
    this.setReactInputValue(element, "");
    await this.sleep(200);

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const currentVal = element.value || "";
      this.setReactInputValue(element, currentVal + char);
      element.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true }));
      await this.sleep(minDelay + Math.floor(Math.random() * (maxDelay - minDelay)));
    }
    
    // Explicit completion sequence
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    element.dispatchEvent(new Event("blur", { bubbles: true }));
    await this.sleep(500);
    const current = (element.value || element.innerText || element.textContent || "").trim();
    const expected = String(text).trim();
    const currentDigits = current.replace(/[^\d]/g, "");
    const expectedDigits = expected.replace(/[^\d]/g, "");
    if (expectedDigits && currentDigits) return currentDigits.includes(expectedDigits);
    return current.toLowerCase().includes(expected.toLowerCase().slice(0, 3));
  }

  async fillInput(element, value) {
    if (!element || value === null || value === undefined) return false;
    if (this.isFacebookSearchElement(element)) {
      console.log("[MP][GUARD] Refusing to fill Facebook search input");
      return false;
    }
    element.scrollIntoView({ block: "center", behavior: "instant" });
    await this.sleep(150);
    this.reactClick(element);
    element.focus();
    await this.sleep(300);
    const text = String(value);
    if (element.tagName === "INPUT" || element.tagName === "TEXTAREA") {
      this.setReactInputValue(element, text);
    } else {
      try {
        document.execCommand("selectAll", false, null);
        document.execCommand("delete", false, null);
        document.execCommand("insertText", false, text);
      } catch (_) {}
      if (!this.fieldHasValue(element, text)) {
        try {
          element.textContent = text;
        } catch (_) {}
      }
      element.dispatchEvent(new InputEvent("beforeinput", { bubbles: true, composed: true, inputType: "insertText", data: text }));
      element.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: "insertText", data: text }));
    }
    
    // Explicit completion sequence
    element.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", code: "Tab", bubbles: true, cancelable: true }));
    element.dispatchEvent(new KeyboardEvent("keyup", { key: "Tab", code: "Tab", bubbles: true, cancelable: true }));
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    element.dispatchEvent(new Event("blur", { bubbles: true }));
    await this.sleep(500);
    const current = (element.value || element.innerText || element.textContent || "").trim();
    const expected = String(value).trim();
    const currentDigits = current.replace(/[^\d]/g, "");
    const expectedDigits = expected.replace(/[^\d]/g, "");
    if (expectedDigits && currentDigits) return currentDigits.includes(expectedDigits);
    return current.toLowerCase().includes(expected.toLowerCase().slice(0, 3));
  }

  async fillTextField(element, value) {
    if (!element || value === null || value === undefined) return false;
    if (this.isFacebookSearchElement(element)) {
      console.log("[MP][GUARD] Refusing to fill Facebook search input");
      return false;
    }
    const text = String(value);
    element.scrollIntoView({ block: "center", behavior: "instant" });
    await this.sleep(150);
    this.reactClick(element);
    element.focus();
    await this.sleep(300);
    
    if (element.isContentEditable || element.getAttribute("contenteditable") === "true") {
      document.execCommand("selectAll", false, null);
      document.execCommand("insertText", false, text);
      element.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: "insertFromPaste", data: text }));
    } else if (element.getAttribute?.("role") === "textbox" && element.tagName !== "TEXTAREA" && element.tagName !== "INPUT") {
      try {
        element.textContent = "";
        element.dispatchEvent(new InputEvent("beforeinput", { bubbles: true, composed: true, inputType: "insertText", data: text }));
        element.textContent = text;
        element.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: "insertText", data: text }));
      } catch (_) {
        element.textContent = text;
        element.dispatchEvent(new Event("input", { bubbles: true }));
      }
    } else {
      this.setReactInputValue(element, text);
    }
    
    // Explicit completion sequence
    ["input", "change", "blur"].forEach(e => element.dispatchEvent(new Event(e, { bubbles: true })));
    await this.sleep(500);
    return this.fieldHasValue(element, text);
  }

  fieldHasValue(element, expected) {
    if (!element) return false;
    const actual = String(element.value || element.innerText || element.textContent || "").trim();
    const wanted = String(expected || "").trim();
    if (!wanted) return true;
    if (!actual) return false;
    const actualNorm = this.normalizeText(actual);
    const wantedNorm = this.normalizeText(wanted);
    const actualDigits = actual.replace(/[^\d]/g, "");
    const wantedDigits = wanted.replace(/[^\d]/g, "");
    if (wantedDigits && actualDigits) return actualDigits.includes(wantedDigits);
    return actualNorm === wantedNorm || actualNorm.includes(wantedNorm) || wantedNorm.includes(actualNorm);
  }

  fieldHasDescriptionValue(element, expected) {
    if (this.fieldHasValue(element, expected)) return true;
    const actual = this.normalizeText(String(element?.value || element?.innerText || element?.textContent || ""));
    const wanted = this.normalizeText(String(expected || ""));
    if (!wanted) return true;
    if (actual.length >= Math.min(120, Math.max(40, wanted.length * 0.45))) return true;
    const words = wanted
      .split(/\s+/)
      .filter((word) => word.length >= 4 && !/^https?:\/\//i.test(word))
      .slice(0, 35);
    if (words.length === 0) return actual.length > 0;
    const matched = words.filter((word) => actual.includes(word)).length;
    return matched / words.length >= 0.55;
  }

  async selectMatchingSuggestion(value) {
    const wanted = this.normalizeText(value);
    await this.sleep(700);
    const options = Array.from(document.querySelectorAll('[role="option"], [role="menuitem"]'))
      .filter((option) => this.isVisible(option));
    const match = options.find((option) => {
      const text = this.normalizeText(option.innerText || option.textContent || "");
      return text && (text === wanted || text.includes(wanted) || wanted.includes(text));
    }) || options[0];
    if (!match) return false;
    this.reactClick(match);
    await this.sleep(800);
    await this.closeOpenDropdowns();
    return true;
  }

  async pressCommitKeys(element) {
    if (!element) return;
    ["Enter", "Tab"].forEach((key) => {
      element.dispatchEvent(new KeyboardEvent("keydown", { key, code: key, bubbles: true, cancelable: true }));
      element.dispatchEvent(new KeyboardEvent("keyup", { key, code: key, bubbles: true, cancelable: true }));
    });
    await this.sleep(400);
  }

  async fillAutocompleteTextField(element, value, fieldName = "text") {
    if (!element || value === null || value === undefined || String(value).trim() === "") return false;
    if (this.isFacebookSearchElement(element)) {
      console.log(`[MP][GUARD] Refusing to fill Facebook search input for ${fieldName}`);
      return false;
    }

    const text = String(value).trim();
    this.appendAutomationLog("autocomplete_fill_start", fieldName, { value: this.maskFieldValue(text) });
    element.scrollIntoView({ block: "center", behavior: "instant" });
    await this.sleep(250);

    for (let attempt = 1; attempt <= 3; attempt++) {
      this.reactClick(element);
      element.focus();
      await this.sleep(250);

      try {
        element.dispatchEvent(new KeyboardEvent("keydown", { key: "a", code: "KeyA", ctrlKey: true, bubbles: true, cancelable: true }));
        element.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", code: "Backspace", bubbles: true, cancelable: true }));
      } catch (_) {}

      this.setReactInputValue(element, "");
      await this.sleep(150);
      this.setReactInputValue(element, text);

      try {
        element.dispatchEvent(new InputEvent("beforeinput", { bubbles: true, composed: true, inputType: "insertText", data: text }));
        element.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: "insertText", data: text }));
      } catch (_) {
        element.dispatchEvent(new Event("input", { bubbles: true }));
      }
      element.dispatchEvent(new Event("change", { bubbles: true }));

      const suggestionSelected = await this.selectMatchingSuggestion(text);
      if (!suggestionSelected) {
        await this.pressCommitKeys(element);
      }

      await this.sleep(500);
      if (this.fieldHasValue(element, text) || suggestionSelected) {
        this.appendAutomationLog("autocomplete_fill_done", fieldName, { attempt, suggestion_selected: suggestionSelected });
        return true;
      }

      const typed = await this.typeSlowly(element, text, 20, 45);
      await this.selectMatchingSuggestion(text);
      await this.pressCommitKeys(element);
      if (typed || this.fieldHasValue(element, text)) {
        this.appendAutomationLog("autocomplete_fill_done", fieldName, { attempt, typed: true });
        return true;
      }
    }

    this.appendAutomationLog("autocomplete_fill_failed", fieldName, { value: this.maskFieldValue(text) });
    return false;
  }

  fieldInputCandidates(fieldName, primaryElement = null) {
    const candidates = [];
    const add = (el) => {
      if (el && this.isFieldCandidate(el) && !candidates.includes(el)) candidates.push(el);
    };
    add(primaryElement);
    if (fieldName === "mileage") add(this.findMileageInput());
    if (fieldName === "price") add(this.findPriceInput());
    if (fieldName === "description") add(this.findDescriptionBox());
    add(this.findInputByOrder(fieldName));
    return candidates;
  }

  async fillVehicleTextField(fieldName, value, primaryElement = null) {
    const text = String(value ?? "").trim();
    if (!text) return true;
    const candidates = this.fieldInputCandidates(fieldName, primaryElement);
    if (candidates.length === 0) {
      this.appendAutomationLog("field_no_candidate", fieldName, { value: this.maskFieldValue(text) });
      return false;
    }
    for (const candidate of candidates) {
      const ok = await this.fillAutocompleteTextField(candidate, text, fieldName);
      if (ok || this.fieldHasValue(candidate, text)) return true;
    }
    return false;
  }

  async fillNumberField(element, value, fieldName = "number") {
    const normalized = this.normalizeIntegerValue(value);
    if (!normalized && normalized !== "0") return false;
    let ok = await this.fillInput(element, normalized);
    if (!ok && !this.fieldHasValue(element, normalized)) {
      this.appendAutomationLog("number_fill_retry_typing", fieldName, { value: normalized });
      try {
        this.reactClick(element);
        element.focus();
        element.dispatchEvent(new KeyboardEvent("keydown", { key: "a", code: "KeyA", ctrlKey: true, bubbles: true, cancelable: true }));
        document.execCommand("selectAll", false, null);
        element.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", code: "Backspace", bubbles: true, cancelable: true }));
        document.execCommand("delete", false, null);
      } catch (_) {}
      ok = await this.typeSlowly(element, normalized, 15, 35);
    }
    await this.pressCommitKeys(element);
    this.appendAutomationLog("number_fill_result", fieldName, { value: normalized, success: ok });
    return ok || this.fieldHasValue(element, normalized);
  }

  async fillVehicleNumberField(fieldName, value, primaryElement = null) {
    const normalized = this.normalizeIntegerValue(value);
    if (!normalized && normalized !== "0") return true;
    const candidates = this.fieldInputCandidates(fieldName, primaryElement);
    if (candidates.length === 0) {
      this.appendAutomationLog("field_no_candidate", fieldName, { value: normalized });
      return false;
    }
    for (const candidate of candidates) {
      const ok = await this.fillNumberField(candidate, normalized, fieldName);
      if (ok || this.fieldHasValue(candidate, normalized)) return true;
    }
    return false;
  }

  async fillDescriptionField(element, value) {
    const text = String(value || "").trim();
    if (!text) return true;
    const candidates = [];
    const add = (el) => {
      if (el && this.isDescriptionField(el) && this.isFieldCandidate(el) && !candidates.includes(el)) candidates.push(el);
    };
    add(element);
    add(this.findDescriptionByOrder());
    for (const candidate of candidates) {
      const ok = await this.fillTextField(candidate, text);
      await this.pressCommitKeys(candidate);
      if (ok || this.fieldHasDescriptionValue(candidate, text)) return true;
    }
    return false;
  }

  getPublishedListingInfo() {
    if (!window.location.href.includes("/marketplace/item/")) return null;
    const match = window.location.href.match(/\/marketplace\/item\/(\d+)/);
    return {
      listing_id: match ? match[1] : "",
      listing_url: window.location.href,
    };
  }

  async publishListingStep() {
    const published = this.getPublishedListingInfo();
    if (published) {
      return { status: "published", ...published };
    }

    await this.closeOpenDropdowns();

    const limitBeforeAction = await this.saveDraftBecauseLimitReached();
    if (limitBeforeAction.status !== "no_limit") return limitBeforeAction;

    const publishBtn = this.findPublishButton();
    if (publishBtn) {
      this.appendAutomationLog("publish_click", "publish", { text: this.buttonText(publishBtn) });
      this.reactClick(publishBtn);
      await this.sleep(8000);
      const limitAfterPublish = await this.saveDraftBecauseLimitReached();
      if (limitAfterPublish.status !== "no_limit") return limitAfterPublish;
      const afterPublish = this.getPublishedListingInfo();
      if (afterPublish) return { status: "published", ...afterPublish };
      return { status: "clicked_publish" };
    }

    const nextBtn = this.findNextButton();
    if (nextBtn) {
      this.appendAutomationLog("submit_click", "next", { text: this.buttonText(nextBtn) });
      this.reactClick(nextBtn);
      await this.sleep(4500);
      const limitAfterNext = await this.saveDraftBecauseLimitReached();
      if (limitAfterNext.status !== "no_limit") return limitAfterNext;
      return { status: "clicked_next" };
    }

    const limitWithoutButton = await this.saveDraftBecauseLimitReached();
    if (limitWithoutButton.status !== "no_limit") return limitWithoutButton;

    return { status: "no_action_button" };
  }

  // Handles Facebook's textarea and contenteditable description variants.
  async fillContentEditable(element, text) {
    if (!element) return;
    if (!element.isContentEditable && element.getAttribute("contenteditable") !== "true") {
      await this.fillInput(element, text);
      return;
    }
    element.focus();
    await this.sleep(300);
    document.execCommand("selectAll", false, null);
    await this.sleep(100);
    document.execCommand("insertText", false, text);
    
    element.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: "insertFromPaste", data: text }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    element.dispatchEvent(new Event("blur", { bubbles: true }));
    await this.sleep(500);
  }
  
  async handleDropdown(label, value, fieldName = "") {
    if (!value) return true;
    console.log(`[MP] Setting ${label}: ${value}`);
    await this.closeOpenDropdowns();

    const trigger = this.findDropdown(label, fieldName);
    if (!trigger) {
      console.log(`[MP] No trigger for ${label}`);
      return false;
    }

    this.reactClick(trigger);
    await this.sleep(450);

    const listbox = await this.waitForElement('[role="listbox"], [role="dialog"] [role="option"]', 6000);
    if (!listbox) {
      console.log(`[MP] Listbox did not appear for ${label}`);
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return false;
    }

    await this.sleep(400);

    const options = Array.from(document.querySelectorAll('[role="option"], [role="menuitem"]'))
      .filter((o) => this.isVisible(o));
    const valueLower = this.normalizeText(String(value));
    const match = options.find((o) => {
      const t = this.normalizeText(o.innerText);
      return t === valueLower || t.includes(valueLower) || valueLower.includes(t);
    });

    if (match) {
      this.reactClick(match);
      await this.sleep(800);
      await this.closeOpenDropdowns();
      console.log(`[MP] Selected via option: ${label}=${match.innerText}`);
      return true;
    }
    if (options.length > 0) {
      console.log(`[MP] No matching option found for ${label}=${value}`);
      await this.closeOpenDropdowns();
      return false;
    }

    await this.closeOpenDropdowns();
    return false;
  }

  async fillLocationField(element, value) {
    const ok = await this.fillTextField(element, value);
    await this.sleep(900);
    const wanted = this.normalizeText(value);
    const options = Array.from(document.querySelectorAll('[role="option"], [role="menuitem"]'))
      .filter((option) => this.isVisible(option));
    const match = options.find((option) => {
      const text = this.normalizeText(option.innerText);
      return text && (text.includes(wanted) || wanted.includes(text) || text.includes("dhaka"));
    });
    if (match) {
      this.reactClick(match);
      await this.sleep(700);
    }
    return ok;
  }

  findMakeInput() {
    const ordered = this.findInputByOrder("make");
    const el = ordered || this.findElement([
      'input[placeholder*="Make" i]',
      'textarea[placeholder*="Make" i]',
      'input[name="make"]',
      'textarea[name="make"]',
      'input[aria-label*="make" i]',
      'textarea[aria-label*="make" i]',
      'input[id*="make" i]',
      'textarea[id*="make" i]',
    ]) || this.findByLabelText("Make");
    this.logFieldDetection("make", !!el, el ? "selector_or_label" : "");
    return el;
  }

  findModelInput() {
    const ordered = this.findInputByOrder("model");
    const el = ordered || this.findElement([
      'input[placeholder*="Model" i]',
      'textarea[placeholder*="Model" i]',
      'input[name="model"]',
      'textarea[name="model"]',
      'input[aria-label*="model" i]',
      'textarea[aria-label*="model" i]',
      'input[id*="model" i]',
      'textarea[id*="model" i]',
    ]) || this.findByLabelText("Model");
    this.logFieldDetection("model", !!el, el ? "selector_or_label" : "");
    return el;
  }

  isInputOrTextarea(el) {
    return Boolean(el && (
      el.tagName === "INPUT" ||
      el.tagName === "TEXTAREA" ||
      el.getAttribute?.("role") === "spinbutton" ||
      el.getAttribute?.("contenteditable") === "true" ||
      el.isContentEditable
    ));
  }

  isDescriptionField(el) {
    if (!el) return false;
    if (el.tagName === "TEXTAREA" || el.getAttribute?.("role") === "textbox" || el.isContentEditable || el.getAttribute("contenteditable") === "true") {
      return true;
    }
    if (el.tagName === "INPUT") {
      const text = this.fieldIdentityText(el);
      return text.includes("description") || text.includes("describe");
    }
    return false;
  }

  setDetectedField(fieldName, found, kind, detail = "") {
    this.fieldResults.detected_fields[fieldName] = {
      found: Boolean(found),
      kind,
      detail: String(detail || ""),
      at: new Date().toISOString(),
    };
    console.log(`[MP][DETECT] ${fieldName} found=${Boolean(found)} kind=${kind} detail=${String(detail || "")}`);
    this.appendAutomationLog("detect", fieldName, {
      found: Boolean(found),
      kind,
      detail: String(detail || ""),
    });
  }

  detectMarketplaceFields(targetFields = null) {
    const targets = Array.isArray(targetFields) ? new Set(targetFields) : null;
    const shouldDetect = (fieldName) => !targets || targets.has(fieldName);
    const detected = {
      vehicle_type: {
        kind: "dropdown",
        element: shouldDetect("vehicle_type") ? (this.findDropdown("Vehicle Type", "vehicle_type") || this.findDropdown("Vehicle type", "vehicle_type")) : null,
      },
      year: {
        kind: "dropdown",
        element: shouldDetect("year") ? (this.findDropdown("Year", "year") || this.findDropdown("Model year", "year") || this.findDropdownByOrder("year")) : null,
      },
      make: {
        kind: "text",
        element: shouldDetect("make") ? this.findMakeInput() : null,
      },
      model: {
        kind: "text",
        element: shouldDetect("model") ? this.findModelInput() : null,
      },
      mileage: {
        kind: "number",
        element: shouldDetect("mileage") ? this.findMileageInput() : null,
      },
      location: {
        kind: "text",
        element: shouldDetect("location") ? this.findLocationInput() : null,
      },
      body_style: {
        kind: "dropdown",
        element: shouldDetect("body_style") ? (this.findBodyStyleDropdown() || this.findDropdownByOrder("body_style")) : null,
      },
      condition: {
        kind: "dropdown",
        element: shouldDetect("condition") ? (this.findConditionDropdown() || this.findDropdownByOrder("condition")) : null,
      },
      fuel_type: {
        kind: "dropdown",
        element: shouldDetect("fuel_type") ? (this.findFuelTypeDropdown() || this.findDropdownByOrder("fuel_type")) : null,
      },
      transmission: {
        kind: "dropdown",
        element: shouldDetect("transmission") ? (this.findTransmissionDropdown() || this.findDropdownByOrder("transmission")) : null,
      },
      add_photos: {
        kind: "file",
        element: shouldDetect("add_photos") ? this.findPhotoInput() : null,
      },
      description: {
        kind: "description",
        element: shouldDetect("description") ? this.findDescriptionBox() : null,
      },
      price: {
        kind: "number",
        element: shouldDetect("price") ? this.findPriceInput() : null,
      },
    };

    detected.vehicle_type.found = Boolean(detected.vehicle_type.element);
    detected.year.found = Boolean(detected.year.element);
    detected.make.found = this.isInputOrTextarea(detected.make.element);
    detected.model.found = this.isInputOrTextarea(detected.model.element);
    detected.mileage.found = this.isInputOrTextarea(detected.mileage.element);
    detected.location.found = this.isInputOrTextarea(detected.location.element);
    detected.body_style.found = Boolean(detected.body_style.element);
    detected.condition.found = Boolean(detected.condition.element);
    detected.fuel_type.found = Boolean(detected.fuel_type.element);
    detected.transmission.found = Boolean(detected.transmission.element);
    detected.add_photos.found = Boolean(detected.add_photos.element);
    detected.description.found = this.isDescriptionField(detected.description.element);
    detected.price.found = this.isInputOrTextarea(detected.price.element);

    Object.entries(detected).forEach(([fieldName, info]) => {
      if (!shouldDetect(fieldName)) return;
      const tag = info.element?.tagName || "none";
      const role = info.element?.getAttribute?.("role") || "";
      info.detail = `${tag}${role ? `[role=${role}]` : ""}`;
      this.setDetectedField(fieldName, info.found, info.kind, info.detail);
    });

    return detected;
  }

  detectVehicleTypeField() {
    const element = this.findDropdown("Vehicle Type", "vehicle_type") || this.findDropdown("Vehicle type", "vehicle_type") || this.findDropdownByOrder("vehicle_type");
    const tag = element?.tagName || "none";
    const role = element?.getAttribute?.("role") || "";
    const detail = `${tag}${role ? `[role=${role}]` : ""}`;
    const info = {
      kind: "dropdown",
      element,
      found: Boolean(element),
      detail,
    };
    this.setDetectedField("vehicle_type", info.found, info.kind, info.detail);
    console.log("[MP][VEHICLE_TYPE] Detection result", {
      found: info.found,
      detail: info.detail,
    });
    return info;
  }

  setFieldResult(kind, fieldName, success, detail = "") {
    const bucket = kind === "dropdown" ? "dropdown_fields" : "input_fields";
    this.fieldResults[bucket][fieldName] = {
      success: Boolean(success),
      detail: String(detail || ""),
      at: new Date().toISOString(),
    };
    console.log(`[MP][FIELD] ${bucket}.${fieldName} success=${Boolean(success)} detail=${String(detail || "")}`);
    this.appendAutomationLog("fill_result", fieldName, {
      kind,
      success: Boolean(success),
      detail: String(detail || ""),
    });
  }

  requiredMarketplaceFields() {
    const fields = [
      { kind: "dropdown", field: "vehicle_type" },
      { kind: "input", field: "add_photos" },
      { kind: "input", field: "location" },
      { kind: "dropdown", field: "year" },
      { kind: "input", field: "make" },
      { kind: "input", field: "model" },
      { kind: "input", field: "mileage" },
      { kind: "dropdown", field: "body_style" },
      { kind: "dropdown", field: "condition" },
      { kind: "input", field: "price" },
      { kind: "dropdown", field: "fuel_type" },
      { kind: "dropdown", field: "transmission" },
      { kind: "input", field: "description" },
    ];
    if (this.findTitleInput() || String(this.getMarketplaceValue("title") || this.vehicleData?.title || this.vehicleData?.marketplace_title || "").trim()) {
      fields.splice(2, 0, { kind: "input", field: "title" });
    }
    return fields;
  }

  getRequiredFieldOrderText() {
    return this.requiredMarketplaceFields().map(({ field }) => field).join(" -> ");
  }

  getFieldResult(kind, fieldName) {
    const bucket = kind === "dropdown" ? this.fieldResults.dropdown_fields : this.fieldResults.input_fields;
    return bucket?.[fieldName] || null;
  }

  expectedFieldValue(fieldName) {
    return {
      title: this.getMarketplaceValue("title", this.vehicleData?.marketplace_title || this.vehicleData?.title || ""),
      vehicle_type: this.getVehicleTypeValue(),
      location: this.getLocationValue(),
      year: this.getMarketplaceValue("year"),
      make: this.getMarketplaceValue("make"),
      model: this.getMarketplaceValue("model"),
      mileage: this.getMileageValue(),
      body_style: this.getBodyStyleValue(),
      condition: this.getConditionValue(),
      price: this.getPriceValue(),
      fuel_type: this.getFuelTypeValue(),
      transmission: this.getTransmissionValue(),
      description: this.getDescriptionValue(),
      add_photos: String(this.normalizeImageUrls(this.vehicleData).length),
    }[fieldName] || "";
  }

  currentFieldElement(fieldName) {
    return {
      title: () => this.findTitleInput(),
      vehicle_type: () => this.findDropdown("Vehicle Type", "vehicle_type") || this.findDropdown("Vehicle type", "vehicle_type") || this.findDropdownByOrder("vehicle_type"),
      location: () => this.findLocationInput(),
      year: () => this.findDropdown("Year", "year") || this.findDropdown("Model year", "year") || this.findDropdownByOrder("year"),
      make: () => this.findMakeInput(),
      model: () => this.findModelInput(),
      mileage: () => this.findMileageInput(),
      body_style: () => this.findBodyStyleDropdown() || this.findDropdownByOrder("body_style"),
      condition: () => this.findConditionDropdown() || this.findDropdownByOrder("condition"),
      price: () => this.findPriceInput(),
      fuel_type: () => this.findFuelTypeDropdown() || this.findDropdownByOrder("fuel_type"),
      transmission: () => this.findTransmissionDropdown() || this.findDropdownByOrder("transmission"),
      description: () => this.findDescriptionBox(),
      add_photos: () => this.findPhotoInput(),
    }[fieldName]?.() || null;
  }

  fieldActualText(el) {
    return String(
      el?.value ||
      el?.innerText ||
      el?.textContent ||
      el?.getAttribute?.("aria-valuetext") ||
      el?.getAttribute?.("aria-label") ||
      ""
    ).trim();
  }

  hasPhotoAttachment() {
    const urls = this.normalizeImageUrls(this.vehicleData);
    if (urls.length === 0) return false;
    const result = this.getFieldResult("input", "add_photos");
    if (result?.success === true) return true;
    const previewCount = Array.from(document.querySelectorAll('img[src^="blob:"], img[src^="data:"], img[alt*="photo" i], img[alt*="image" i]'))
      .filter((img) => this.isVisible(img) && !img.closest?.('[role="navigation"], nav, header'))
      .length;
    return previewCount > 0;
  }

  formFieldReviewRows() {
    const rows = [];
    for (const { kind, field } of this.requiredMarketplaceFields()) {
      const validation = this.validateRequiredField(kind, field);
      rows.push({
        field,
        kind,
        expected: this.maskFieldValue(validation.expected || ""),
        filled: this.maskFieldValue(validation.actual || ""),
        status: validation.ok ? "filled" : "missing_or_blank",
        reason: validation.reason,
        detected: Boolean(this.currentFieldElement(field)) || field === "add_photos",
      });
    }
    return rows;
  }

  logFormFieldReview(rows, phase = "before_repair") {
    const safeRows = Array.isArray(rows) ? rows : [];
    this.lastFormReviewSummary = {
      phase,
      total: safeRows.length,
      filled: safeRows.filter((row) => row.status === "filled").length,
      missing: safeRows.filter((row) => row.status !== "filled").map((row) => row.field),
    };
    console.group(`[MP][FORM_REVIEW] ${phase}: ${safeRows.filter((r) => r.status !== "filled").length} missing`);
    try {
      console.table(safeRows);
    } catch (_) {
      console.log(safeRows);
    }
    console.groupEnd();
    this.appendAutomationLog("form_field_review", "marketplace", {
      phase,
      rows: safeRows,
    });
  }

  async repairMarketplaceField(fieldName) {
    const expected = this.expectedFieldValue(fieldName);
    this.appendAutomationLog("field_repair_start", fieldName, {
      expected: this.maskFieldValue(expected || ""),
    });

    if (fieldName === "add_photos") {
      const urls = this.normalizeImageUrls(this.vehicleData);
      if (urls.length === 0) {
        this.setFieldResult("input", "add_photos", false, "repair_no_image_urls");
        return false;
      }
      await this.uploadPhotos(urls);
      const ok = this.hasPhotoAttachment();
      this.setFieldResult("input", "add_photos", ok, ok ? "repair_uploaded" : "repair_upload_failed");
      return ok;
    }

    if (!expected && expected !== "0") {
      this.setFieldResult("input", fieldName, false, "repair_expected_value_missing");
      return false;
    }

    await this.closeOpenDropdowns();
    await this.sleep(250);

    let ok = false;
    switch (fieldName) {
      case "title":
        ok = await this.fillVehicleTextField("title", expected, this.findTitleInput());
        this.setFieldResult("input", "title", ok, ok ? "repair_filled" : "repair_failed");
        break;
      case "vehicle_type":
        ok = (await this.ensureDropdownCandidateSelection(["Vehicle Type", "Vehicle type", "Category"], "vehicle_type", expected)).ok;
        this.setFieldResult("dropdown", "vehicle_type", ok, ok ? `repair_selected_${expected}` : "repair_selection_failed");
        break;
      case "location":
        ok = await this.fillLocationField(this.findLocationInput(), expected);
        this.setFieldResult("input", "location", ok, ok ? "repair_filled" : "repair_failed");
        break;
      case "year":
        ok = await this.ensureAnyDropdownSelection(["Year", "Model year"], String(expected), 3, "year");
        this.setFieldResult("dropdown", "year", ok, ok ? `repair_selected_${expected}` : "repair_selection_failed");
        break;
      case "make":
      case "model":
        ok = await this.fillVehicleTextField(fieldName, expected, this.currentFieldElement(fieldName));
        this.setFieldResult("input", fieldName, ok, ok ? "repair_filled" : "repair_failed");
        break;
      case "mileage":
      case "price":
        ok = await this.fillVehicleNumberField(fieldName, expected, this.currentFieldElement(fieldName));
        this.setFieldResult("input", fieldName, ok, ok ? "repair_filled" : "repair_failed");
        break;
      case "body_style":
        ok = (await this.ensureDropdownCandidateSelection(["Body style", "Body Style", "Body type", "Body Type"], "body_style", expected)).ok;
        this.setFieldResult("dropdown", "body_style", ok, ok ? `repair_selected_${expected}` : "repair_selection_failed");
        break;
      case "condition":
        ok = (await this.ensureDropdownCandidateSelection(["Condition", "Vehicle condition"], "condition", expected)).ok;
        this.setFieldResult("dropdown", "condition", ok, ok ? `repair_selected_${expected}` : "repair_selection_failed");
        break;
      case "fuel_type":
        ok = (await this.ensureDropdownCandidateSelection(["Fuel Type", "Fuel type", "Fuel"], "fuel_type", expected)).ok;
        this.setFieldResult("dropdown", "fuel_type", ok, ok ? `repair_selected_${expected}` : "repair_selection_failed");
        break;
      case "transmission":
        ok = (await this.ensureDropdownCandidateSelection(["Transmission", "Transmission type"], "transmission", expected)).ok;
        this.setFieldResult("dropdown", "transmission", ok, ok ? `repair_selected_${expected}` : "repair_selection_failed");
        break;
      case "description":
        ok = await this.fillDescriptionField(this.findDescriptionBox(), expected);
        this.setFieldResult("input", "description", ok, ok ? "repair_filled" : "repair_failed");
        break;
      default:
        ok = false;
    }

    await this.closeOpenDropdowns();
    this.appendAutomationLog("field_repair_done", fieldName, { success: ok });
    return ok;
  }

  async auditAndRepairMarketplaceForm() {
    const beforeRows = this.formFieldReviewRows();
    this.logFormFieldReview(beforeRows, "before_repair");
    const missingRows = beforeRows.filter((row) => row.status !== "filled");

    if (missingRows.length === 0) {
      this.updateStatus(`Form audit passed. ${beforeRows.length}/${beforeRows.length} fields filled.`);
      return { complete: true, missing: [], rows: beforeRows };
    }

    this.formReviewRepairAttempts += 1;
    this.updateStatus(`Form audit found ${missingRows.length} blank/missing field(s). Repairing: ${missingRows.map((row) => row.field).join(", ")}`, true);

    for (const row of missingRows) {
      await this.repairMarketplaceField(row.field);
      await this.sleep(400);
    }

    const afterRows = this.formFieldReviewRows();
    this.logFormFieldReview(afterRows, `after_repair_${this.formReviewRepairAttempts}`);
    const stillMissing = afterRows.filter((row) => row.status !== "filled").map((row) => row.field);
    this.appendAutomationLog("form_repair_summary", "marketplace", {
      attempt: this.formReviewRepairAttempts,
      repaired_fields: missingRows.map((row) => row.field),
      still_missing: stillMissing,
    });

    return {
      complete: stillMissing.length === 0,
      missing: stillMissing,
      rows: afterRows,
    };
  }

  validateRequiredField(kind, fieldName) {
    const result = this.getFieldResult(kind, fieldName);
    const expected = this.expectedFieldValue(fieldName);

    if (fieldName === "add_photos") {
      const ok = this.hasPhotoAttachment();
      return { ok, reason: ok ? "photo_attached" : "photo_missing" };
    }

    if (!expected && expected !== "0") {
      return { ok: false, reason: "expected_value_missing" };
    }

    if (kind === "dropdown") {
      const el = this.currentFieldElement(fieldName);
      const actual = this.fieldActualText(el);
      const resultOk = result?.success === true;
      const normActual = this.normalizeText(actual);
      const labelText = this.normalizeText(fieldName).replace("_", " ");
      const actualLooksFilled = Boolean(normActual) && ![
        labelText,
        `select ${labelText}`,
        `choose ${labelText}`,
      ].includes(normActual);
      return {
        ok: resultOk && Boolean(el) && actualLooksFilled,
        reason: resultOk ? (actualLooksFilled ? "dropdown_selected" : "dropdown_visual_blank") : "dropdown_result_failed",
        actual,
        expected,
      };
    }

    const el = this.currentFieldElement(fieldName);
    if (!el) return { ok: false, reason: "field_not_detected", expected };

    let ok = false;
    if (fieldName === "description") {
      ok = this.fieldHasDescriptionValue(el, expected);
    } else {
      ok = this.fieldHasValue(el, expected);
    }

    return {
      ok,
      reason: ok ? "field_value_confirmed" : "field_blank_or_mismatch",
      actual: this.fieldActualText(el),
      expected,
    };
  }

  getIncompleteRequiredFields() {
    const missing = [];
    const details = {};
    for (const { kind, field } of this.requiredMarketplaceFields()) {
      const validation = this.validateRequiredField(kind, field);
      details[field] = {
        ok: validation.ok,
        reason: validation.reason,
        actual: this.maskFieldValue(validation.actual || ""),
        expected: this.maskFieldValue(validation.expected || ""),
      };
      if (!validation.ok) missing.push(field);
    }
    this.appendAutomationLog("required_field_validation", "marketplace", {
      required_order: this.getRequiredFieldOrderText(),
      missing_fields: missing,
      details,
    });
    return missing;
  }

  async checkFormCompleteness() {
    const required = [
      { field: "vehicle_type", kind: "dropdown" },
      { field: "year", kind: "dropdown" },
      { field: "make", kind: "input" },
      { field: "model", kind: "input" },
      { field: "price", kind: "input" },
      { field: "mileage", kind: "input" },
      { field: "body_style", kind: "dropdown" },
      { field: "condition", kind: "dropdown" },
      { field: "description", kind: "input" }
    ];

    const missing = [];
    for (const { kind, field } of required) {
      const result = this.getFieldResult(kind, field);
      if (!result || !result.success) {
        missing.push(field);
      }
    }
    
    if (missing.length > 0) {
      console.warn(`[MP] Missing critical fields: ${missing.join(", ")}`);
      return false;
    }
    return true;
  }

  async blockPublishIfFormIncomplete() {
    const audit = await this.auditAndRepairMarketplaceForm();
    if (audit.complete) {
      this.updateStatus("Form complete after review. Proceeding to submit/publish...");
      return false;
    }

    if (this.formReviewRepairAttempts >= this.maxFormReviewRepairAttempts) {
      this.updateStatus(`Form still incomplete after repair attempts: ${audit.missing.join(", ")}`, true);
      await this.reportToDjango("failed", {
        error: "Marketplace form fields still missing after automatic repair",
        missing_fields: audit.missing,
      });
      this.finish(false, "MARKETPLACE FORM INCOMPLETE", true);
      return true;
    }

    this.updateStatus(`Form incomplete. Rechecking after repair: ${audit.missing.join(", ")}`, true);
    return true; // Block publish for this tick; next state loop reviews again.
  }

  logFieldDetection(fieldName, found, selectorHint = "") {
    console.log(`[MP][DETECT] ${fieldName} found=${Boolean(found)} ${selectorHint ? `via=${selectorHint}` : ""}`);
  }

  async ensureDropdownSelection(label, value, attempts = 3, fieldName = "") {
    const normalized = String(value ?? "").trim();
    if (!normalized) {
      this.setFieldResult("dropdown", label, false, "empty_value");
      return false;
    }
    for (let i = 0; i < attempts; i++) {
      this.appendAutomationLog("fill_attempt", label, {
        kind: "dropdown",
        value: this.maskFieldValue(normalized),
        attempt: i + 1,
      });
      const ok = await this.handleDropdown(label, normalized, fieldName);
      if (ok) {
        this.setFieldResult("dropdown", label, true, `selected_attempt_${i + 1}`);
        if (fieldName) this.markFieldComplete(fieldName);
        // COLLAPSE/BLUR AFTER SUCCESS - AGGRESSIVE
        await this.closeOpenDropdowns();
        return true;
      }
      await this.sleep(900);
    }
    this.setFieldResult("dropdown", label, false, "selection_failed");
    await this.closeOpenDropdowns();
    return false;
  }

  async ensureAnyDropdownSelection(labels, value, attempts = 3, fieldName = "") {
    const names = Array.isArray(labels) ? labels : [labels];
    for (const name of names) {
      const ok = await this.ensureDropdownSelection(name, value, attempts, fieldName);
      if (ok) return true;
    }
    return false;
  }

  // Backward-compatible aliases for stale cached builds / typoed calls.
  async ensureAnyDropDownSelection(labels, value, attempts = 3, fieldName = "") {
    return this.ensureAnyDropdownSelection(labels, value, attempts, fieldName);
  }

  async ensurePAntPDroPPDownPSelection(labels, value, attempts = 3, fieldName = "") {
    return this.ensureAnyDropdownSelection(labels, value, attempts, fieldName);
  }

  async uploadPhotos(imageUrls) {
    const urls = this.normalizeImageUrls({ image_urls: imageUrls });
    console.log("[MP][PHOTO] Starting photo upload sequence", { count: urls.length, urls });
    this.appendAutomationLog("detect", "add_photos", {
      kind: "file",
      found: Boolean(this.findPhotoInput()),
      image_url_count: urls.length,
      image_urls: urls,
    });
    if (urls.length === 0) {
      console.log("[MP][PHOTO] No image_urls were provided by automobile data.");
      this.setFieldResult("input", "add_photos", false, "no_image_urls");
      return false;
    }
    
    // Facebook Marketplace 'Add Photos' can be tricky. Use an aggressive search.
    const findFileInput = () => {
      // Look for input with 'image' in accept or 'file' type, often inside a hidden span or label
      const allFiles = Array.from(document.querySelectorAll('input[type="file"]'));
      return allFiles.find(el => 
        (el.accept && el.accept.includes("image")) || 
        el.closest('div[aria-label*="photo" i], div[aria-label*="image" i], div[role="button"][aria-label*="photo" i]')
      ) || document.querySelector('input[type="file"][accept*="image"]') || document.querySelector('input[type="file"]');
    };

    let fileInput = findFileInput();
    
    if (!fileInput) {
      console.log("[MP][DEBUG] Photo input not found! Searching inside 'Add Photos' labeled containers...");
      const photoContainers = Array.from(document.querySelectorAll('[aria-label*="Photo" i], [aria-label*="Add Photos" i]'));
      for (const container of photoContainers) {
        fileInput = container.querySelector('input[type="file"]');
        if (fileInput) break;
      }
    }

    if (!fileInput) {
      const addPhotosButton = this.findAddPhotosButton();
      console.log("[MP][PHOTO] File input not found before click. Add Photos button:", addPhotosButton);
      this.appendAutomationLog("detect", "add_photos_button", {
        kind: "button",
        found: Boolean(addPhotosButton),
        detail: addPhotosButton ? this.normalizeText(addPhotosButton.innerText || addPhotosButton.getAttribute("aria-label") || "") : "none",
      });
      if (addPhotosButton) {
        this.reactClick(addPhotosButton);
        await this.sleep(1200);
        fileInput = findFileInput() || this.findPhotoInput();
      }
    }

    if (!fileInput) {
      this.updateStatus("Photo input not found! Retrying...", true);
      this.setFieldResult("input", "add_photos", false, "file_input_not_found");
      return false;
    }

    console.log("[MP][DEBUG] Found photo input. Preparing files...", {
      accept: fileInput.getAttribute("accept"),
      multiple: fileInput.multiple,
      hidden: !this.isVisible(fileInput),
    });

    try {
      const files = [];
      for (const url of urls) {
        try {
          console.log("[MP][PHOTO] Fetching image URL for file upload:", url);
          const blob = await this.fetchImageBlob(url);
          if (blob) {
            const file = new File([blob], `vehicle_${Date.now()}_${files.length + 1}.jpg`, { type: blob.type || "image/jpeg" });
            files.push(file);
            this.appendAutomationLog("fill_attempt", "add_photos", {
              kind: "file",
              value: url,
              file_name: file.name,
              blob_type: blob.type || "image/jpeg",
              blob_size: blob.size,
            });
          } else {
            this.appendAutomationLog("fill_result", "add_photos", {
              kind: "file",
              success: false,
              detail: `fetch_failed:${url}`,
            });
          }
        } catch (e) {
          console.error("[MP][DEBUG] Image fetch failed:", url, e);
        }
      }

      if (files.length === 0) {
        this.updateStatus("No images successfully fetched.", true);
        this.setFieldResult("input", "add_photos", false, "no_images_fetched");
        return false;
      }

      console.log(`[MP][PHOTO] Attaching ${files.length} fetched image file(s) to Add Photos input...`);
      const dataTransfer = new DataTransfer();
      files.forEach(f => dataTransfer.items.add(f));
      
      try {
        fileInput.value = "";
      } catch (e) {
        console.log("[MP][PHOTO] Could not clear photo input value before setting files:", e?.message || e);
      }
      try {
        fileInput.files = dataTransfer.files;
      } catch (e) {
        const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "files");
        if (descriptor?.set) {
          descriptor.set.call(fileInput, dataTransfer.files);
        } else {
          Object.defineProperty(fileInput, "files", { value: dataTransfer.files, configurable: true });
        }
      }
      
      // Dispatch events to trigger Facebook's React listeners
      fileInput.dispatchEvent(new Event("input", { bubbles: true, cancelable: true }));
      fileInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }));
      fileInput.dispatchEvent(new Event("blur", { bubbles: true }));

      console.log("[MP][PHOTO] Upload input/change events dispatched.", {
        attached_file_count: fileInput.files?.length || 0,
        file_names: Array.from(fileInput.files || []).map((f) => f.name),
      });
      this.updateStatus(`Uploaded ${files.length} image file(s). Waiting for preview...`);
      await this.sleep(9000);
      const previewCount = Array.from(document.querySelectorAll('img[src^="blob:"], img[src^="data:"], img[alt*="photo" i], img[alt*="image" i]'))
        .filter((img) => this.isVisible(img))
        .length;
      console.log("[MP][PHOTO] Preview check after upload wait", { preview_count: previewCount });
      this.appendAutomationLog("fill_result", "add_photos_preview", {
        kind: "preview",
        success: previewCount > 0,
        detail: `preview_count=${previewCount}`,
      });
      
      this.setFieldResult("input", "add_photos", true, `uploaded_${files.length}_images`);
      return true;
    } catch (e) {
      console.error("[MP][DEBUG] Photo upload process failed:", e);
      this.setFieldResult("input", "add_photos", false, String(e?.message || e));
      return false;
    }
  }

  async selectLocation(location) {
    if (!location) return true;
    const input = this.findLocationInput();
    if (!input) return false;

    // Location is treated as a text field; autocomplete suggestions are not required.
    return this.fillTextField(input, String(location));
  }

  async fetchImageBlob(url) {
    try {
      const direct = await fetch(url, { mode: "cors" });
      if (direct.ok) return await direct.blob();
    } catch (_) {}

    try {
      if (!this.isExtensionContextAlive()) return null;
      const res = await new Promise((resolve) => {
        try {
          chrome.runtime.sendMessage({ type: "FETCH_IMAGE", url }, resolve);
        } catch (_) {
          resolve(null);
        }
      });
      if (!res?.ok || !Array.isArray(res.buffer)) return null;
      return new Blob([new Uint8Array(res.buffer)], { type: res.contentType || "image/jpeg" });
    } catch (_) {
      return null;
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // CALLBACK TO DJANGO
  // ═══════════════════════════════════════════════════════════════

  async reportToDjango(status, data = {}) {
    if (!this.vehicleData) return;

    const payload = {
      automobile_id: this.vehicleData.automobile_id,
      status: status,
      listing_id: data.listing_id || "",
      listing_url: data.listing_url || "",
      error_message: data.error || "",
      reason: data.reason || "",
      missing_fields: data.missing_fields || [],
      screenshot_url: "",
      dropdown_fields: this.fieldResults.dropdown_fields || {},
      input_fields: this.fieldResults.input_fields || {},
      detected_fields: this.fieldResults.detected_fields || {},
      automation_log: this.fieldResults.automation_log || [],
    };

    try {
      if (!this.vehicleData) return;
      // Logic for using correct API base
      const apiBase = this.vehicleData.api_endpoint || "http://127.0.0.1:8000";
      const endpoint = `${apiBase.replace(/\/+$/, "")}/api/automobile/marketplace/callback/`;
      
      console.log(`[MP] Reporting status "${status}" to ${endpoint}`);
      
      await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch (e) {
      console.log("[MP] Failed to report to Django:", e);
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // HYDRATION WAIT
  // ═══════════════════════════════════════════════════════════════
  

  /*
  async waitForReactHydration() {
    this.updateStatus("Waiting for React hydration...");
    for (let i = 0; i < 30; i++) {
      const titleInput = this.findTitleInput();
      const priceInput = this.findPriceInput();
      if (titleInput && priceInput) {
        this.updateStatus("Form ready.");
        return true;
      }
      await this.sleep(1000);
    }
    this.updateStatus("Form did not hydrate in time", true);
    return false;
  }
  */

  async waitForReactHydration() {
    this.updateStatus('Waiting for Marketplace form...');
    for (let i = 0; i < 40; i++) {
      // Look for the form heading or any fieldset — more reliable than input type
      const heading = document.querySelector('h1, h2, [role="heading"]');
      const headingText = this.normalizeText(heading?.innerText || '');
      
      const hasForm = headingText.includes('create') || headingText.includes('listing') 
        || headingText.includes('vehicle') || headingText.includes('নতুন');
      
      // Also accept: any combobox or visible button group (the form skeleton)
      const hasCombobox = document.querySelector('[role="combobox"], [role="spinbutton"]');
      
      if (hasForm || hasCombobox) {
        await this.sleep(1500); // Let remaining fields hydrate
        this.updateStatus('Form ready.');
        return true;
      }
      await this.sleep(750);
    }
    return false;
  }

  normalizeLoadedVehicleData(rawData) {
    const data = rawData && typeof rawData === "object" ? { ...rawData } : {};
    const pick = (...values) => {
      for (const value of values) {
        if (value !== undefined && value !== null && String(value).trim() !== "") return String(value).trim();
      }
      return "";
    };
    const text = [
      data.title,
      data.marketplace_title,
      data.description,
      data.marketplace_copy,
      data.content,
      data.content_post,
    ].filter(Boolean).join("\n");

    if (!data.year) {
      const year = text.match(/\b(19\d{2}|20\d{2})\b/);
      if (year) data.year = year[1];
    }

    if (!data.make || !data.model) {
      const mm = text.match(/\b(?:19\d{2}|20\d{2})\s+([A-Za-z]+)\s+([A-Za-z0-9\-]+)/i)
        || text.match(/\b([A-Za-z]+)\s+([A-Za-z0-9\-]+)\b/);
      if (mm) {
        if (!data.make) data.make = mm[1].replace(/\b\w/g, (c) => c.toUpperCase());
        if (!data.model) data.model = mm[2].replace(/\b\w/g, (c) => c.toUpperCase());
      }
    }

    const extractedMileage = this.extractMileageFromText(text);
    if ((!data.mileage || String(data.mileage).trim() === "0") && extractedMileage) {
      data.mileage = extractedMileage;
    }

    const extractedPrice = this.extractPriceFromText(text);
    if (!data.price && extractedPrice) {
      data.price = extractedPrice;
    }

    data.vehicle_type = "Car/Van";
    data.location = "Dhaka, Bangladesh";
    data.make = pick(data.make);
    data.model = pick(data.model);
    data.year = pick(data.year);
    data.mileage = pick(data.mileage, "0");
    data.price = this.normalizePriceValue(pick(data.price, extractedPrice));
    data.body_style = pick(data.body_style, "Small car");
    data.condition = "Excellent";
    data.fuel_type = pick(data.fuel_type, data.fuel, data.marketplace_fuel_type, "Petrol");
    data.transmission = "Automatic transmission";

    console.log("[MP][DATA] Loaded vehicle payload", {
      automobile_id: data.automobile_id,
      year: data.year,
      make: data.make,
      model: data.model,
      mileage: data.mileage,
      price: data.price,
      body_style: data.body_style,
      condition: data.condition,
      fuel_type: data.fuel_type,
      transmission: data.transmission,
    });
    return data;
  }

  // ═══════════════════════════════════════════════════════════════
  // MAIN STATE MACHINE
  // ═══════════════════════════════════════════════════════════════

  async runStepByStep() {
    if (this.isBusy || this.hasCompleted) return;
    if (!this.ensureVehicleCreatePage()) return;
    this.isBusy = true;
    this.simulateTabActive();

    try {
      const data = await this.getStorageLocal([
        "mpAutoActive", "mpVehicleData", "mpSessionId", "mpSessionExpiresAt", "mpAutoPublish"
      ], {});

      if (!data.mpAutoActive || (data.mpSessionExpiresAt && Date.now() > data.mpSessionExpiresAt)) {
        this.stop();
        return;
      }

      this.vehicleData = this.normalizeLoadedVehicleData(data.mpVehicleData);
      if (!this.vehicleData) {
        this.updateStatus("No vehicle data", true);
        this.stop();
        return;
      }

      this.sessionKey = `mp-blast-done:${data.mpSessionId}`;
      if (sessionStorage.getItem(this.sessionKey) === "done") {
        this.hasCompleted = true;
        this.stop();
        return;
      }

      switch (this.currentState) {
        case MP_STATE.IDLE:
          this.currentState = MP_STATE.LOADING_PAGE;
          this.updateStatus("Initializing Marketplace listing...");
          break;

        case MP_STATE.LOADING_PAGE: {
          const ready = await this.waitForReactHydration();
          if (ready) {
            this.currentState = MP_STATE.FILLING_VEHICLE_TYPE;
            this.updateStatus("Form loaded. Starting serial fill: Vehicle Type...");
          } else {
            this.retryCount++;
            if (this.retryCount > this.maxRetries) {
              this.updateStatus("Form failed to load", true);
              await this.reportToDjango("failed", { error: "Form did not hydrate" });
              this.finish(false);
            }
          }
          break;
        }

        case MP_STATE.FILLING_VEHICLE_TYPE: {
          if (await this.advancePastCompleted("vehicle_type", MP_STATE.UPLOADING_PHOTOS)) break;
          const detected = this.detectMarketplaceFields(["vehicle_type"]);
          const val = this.getVehicleTypeValue();
          if (detected.vehicle_type.found) {
            this.appendAutomationLog("fill_attempt", "vehicle_type", { value: val, target: detected.vehicle_type.detail });
            const selection = await this.ensureDropdownCandidateSelection(["Vehicle Type", "Vehicle type", "Category"], "vehicle_type", val);
            const ok = selection.ok;
            this.setFieldResult("dropdown", "vehicle_type", ok, ok ? `selected_${selection.value}` : "selection_failed");
            if (!ok) {
              if (!await this.retryFieldState(MP_STATE.FILLING_VEHICLE_TYPE, "vehicle_type", "Vehicle Type not filled.")) return;
              break;
            }
          } else {
            if (!await this.retryFieldState(MP_STATE.FILLING_VEHICLE_TYPE, "vehicle_type", "Waiting for Vehicle Type field...")) return;
            break;
          }
          this.markFieldComplete("vehicle_type");
          await this.closeOpenDropdowns();
          this.currentState = MP_STATE.UPLOADING_PHOTOS;
          this.updateStatus(`Vehicle Type set to ${val}. Moving to Photos...`);
          break;
        }

        case MP_STATE.UPLOADING_PHOTOS: {
          if (await this.advancePastCompleted("add_photos", MP_STATE.SETTING_LOCATION)) break;
          const urls = this.normalizeImageUrls(this.vehicleData);
          const detected = this.detectMarketplaceFields(["add_photos"]);
          if (urls.length > 0) {
            this.appendAutomationLog("fill_attempt", "add_photos", {
              value: urls.length,
              target: detected.add_photos.found ? detected.add_photos.detail : "fallback_file_input_search",
            });
            await this.uploadPhotos(urls);
          } else {
            this.setFieldResult("input", "add_photos", false, "no_image_urls");
          }
          this.markFieldComplete("add_photos");
          await this.closeOpenDropdowns();
          this.currentState = MP_STATE.SETTING_LOCATION;
          this.updateStatus("Photos handled. Moving to Location...");
          break;
        }

        case MP_STATE.SETTING_LOCATION: {
          if (await this.advancePastCompleted("location", MP_STATE.FILLING_YEAR)) break;
          const detected = this.detectMarketplaceFields(["location"]);
          const val = this.getLocationValue();
          if (detected.location.found) {
            this.appendAutomationLog("fill_attempt", "location", { value: val, target: detected.location.detail });
            const ok = await this.fillLocationField(detected.location.element, val);
            this.setFieldResult("input", "location", ok, ok ? "filled" : "failed");
            document.body.click(); // Blur active element
            if (!ok) {
              if (!await this.retryFieldState(MP_STATE.SETTING_LOCATION, "location", "Location not filled.")) return;
              break;
            }
          } else {
            if (!await this.retryFieldState(MP_STATE.SETTING_LOCATION, "location", "Waiting for location field...")) return;
            break;
          }
          this.markFieldComplete("location");
          await this.closeOpenDropdowns();
          this.currentState = MP_STATE.FILLING_YEAR;
          this.updateStatus(`Location set to ${val}. Moving to Year...`);
          break;
        }

        case MP_STATE.FILLING_YEAR: {
          if (await this.advancePastCompleted("year", MP_STATE.FILLING_MAKE)) break;
          await this.closeOpenDropdowns();
          const detected = this.detectMarketplaceFields(["year"]);
          const val = this.getMarketplaceValue("year");
          if (detected.year.found && val) {
            this.appendAutomationLog("fill_attempt", "year", { value: val, target: detected.year.detail });
            const ok = await this.ensureAnyDropdownSelection(["Year", "Model year"], String(val), 3, "year");
            this.setFieldResult("dropdown", "year", ok, ok ? `selected_${val}` : "selection_failed");
            if (!ok) {
              if (!await this.retryFieldState(MP_STATE.FILLING_YEAR, "year", "Year not filled.")) return;
              break;
            }
          } else if (val) {
            if (!await this.retryFieldState(MP_STATE.FILLING_YEAR, "year", "Waiting for year field...")) return;
            break;
          }
          this.markFieldComplete("year");
          await this.closeOpenDropdowns();
          this.currentState = MP_STATE.FILLING_MAKE;
          this.updateStatus("Year handled. Moving to Make...");
          break;
        }

        case MP_STATE.FILLING_MAKE: {
          if (await this.advancePastCompleted("make", MP_STATE.FILLING_MODEL)) break;
          const detected = this.detectMarketplaceFields(["make"]);
          const val = this.getMarketplaceValue("make");
          if (val) {
            this.appendAutomationLog("fill_attempt", "make", { value: val, target: detected.make.detail });
            const ok = await this.fillVehicleTextField("make", val, detected.make.element);
            this.setFieldResult("input", "make", ok, ok ? "filled" : "failed");
            if (!ok) {
              await this.failForwardField("make", "make_fill_not_confirmed");
              break;
            }
          } else {
            await this.failForwardField("make", "empty_make_value");
            break;
          }
          this.markFieldComplete("make");
          this.currentState = MP_STATE.FILLING_MODEL;
          this.updateStatus("Make handled. Moving to Model...");
          break;
        }

        case MP_STATE.FILLING_MODEL: {
          if (await this.advancePastCompleted("model", MP_STATE.FILLING_MILEAGE)) break;
          const detected = this.detectMarketplaceFields(["model"]);
          const val = this.getMarketplaceValue("model");
          if (val) {
            this.appendAutomationLog("fill_attempt", "model", { value: val, target: detected.model.detail });
            const ok = await this.fillVehicleTextField("model", val, detected.model.element);
            this.setFieldResult("input", "model", ok, ok ? "filled" : "failed");
            if (!ok) {
              await this.failForwardField("model", "model_fill_not_confirmed");
              break;
            }
          } else {
            await this.failForwardField("model", "empty_model_value");
            break;
          }
          this.markFieldComplete("model");
          this.currentState = MP_STATE.FILLING_MILEAGE;
          this.updateStatus("Model handled. Moving to Mileage...");
          break;
        }

        case MP_STATE.FILLING_MILEAGE: {
          if (await this.advancePastCompleted("mileage", MP_STATE.FILLING_BODY_STYLE)) break;
          const detected = this.detectMarketplaceFields(["mileage"]);
          const val = this.getMileageValue();
          if (val || val === "0") {
            this.appendAutomationLog("fill_attempt", "mileage", { value: val, target: detected.mileage.detail });
            const ok = await this.fillVehicleNumberField("mileage", val, detected.mileage.element);
            this.setFieldResult("input", "mileage", ok, ok ? "filled" : "failed");
            if (!ok) {
              if (!await this.retryFieldState(MP_STATE.FILLING_MILEAGE, "mileage", "Mileage not filled.")) return;
              break;
            }
          } else {
            this.setFieldResult("input", "mileage", false, "empty_mileage_value");
            if (!await this.retryFieldState(MP_STATE.FILLING_MILEAGE, "mileage", "Mileage value missing.")) return;
            break;
          }
          this.markFieldComplete("mileage");
          this.currentState = MP_STATE.FILLING_BODY_STYLE;
          this.updateStatus("Mileage handled. Moving to Body Style...");
          break;
        }

        case MP_STATE.FILLING_BODY_STYLE: {
          if (await this.advancePastCompleted("body_style", MP_STATE.FILLING_CONDITION)) break;
          const detected = this.detectMarketplaceFields(["body_style"]);
          const val = this.getBodyStyleValue();
          if (detected.body_style.found) {
            this.appendAutomationLog("fill_attempt", "body_style", { value: val, target: detected.body_style.detail });
            const selection = await this.ensureDropdownCandidateSelection(["Body style", "Body Style", "Body type", "Body Type"], "body_style", val);
            const ok = selection.ok;
            this.setFieldResult("dropdown", "body_style", ok, ok ? `selected_${selection.value}` : "selection_failed");
            if (!ok) {
              await this.failForwardField("body_style", "body_style_selection_not_confirmed", "dropdown");
              break;
            }
          } else {
            await this.failForwardField("body_style", "body_style_field_not_found", "dropdown");
            break;
          }
          this.markFieldComplete("body_style");
          await this.closeOpenDropdowns();
          this.currentState = MP_STATE.FILLING_CONDITION;
          this.updateStatus("Body Style handled. Moving to Condition...");
          break;
        }

        case MP_STATE.FILLING_CONDITION: {
          if (await this.advancePastCompleted("condition", MP_STATE.FILLING_PRICE)) break;
          const detected = this.detectMarketplaceFields(["condition"]);
          const val = this.getConditionValue();
          if (detected.condition.found) {
            this.appendAutomationLog("fill_attempt", "condition", { value: val, target: detected.condition.detail });
            const selection = await this.ensureDropdownCandidateSelection(["Condition", "Vehicle condition"], "condition", val);
            const ok = selection.ok;
            this.setFieldResult("dropdown", "condition", ok, ok ? `selected_${selection.value}` : "selection_failed");
            if (!ok) {
              await this.failForwardField("condition", "condition_selection_not_confirmed", "dropdown");
              break;
            }
          } else {
            await this.failForwardField("condition", "condition_field_not_found", "dropdown");
            break;
          }
          this.markFieldComplete("condition");
          await this.closeOpenDropdowns();
          this.currentState = MP_STATE.FILLING_PRICE;
          this.updateStatus("Condition handled. Moving to Price...");
          break;
        }

        case MP_STATE.FILLING_PRICE: {
          if (await this.advancePastCompleted("price", MP_STATE.FILLING_FUEL_TYPE)) break;
          const detected = this.detectMarketplaceFields(["price"]);
          const val = this.getPriceValue();
          if (val) {
            this.appendAutomationLog("fill_attempt", "price", { value: val, target: detected.price.detail });
            const ok = await this.fillVehicleNumberField("price", val, detected.price.element);
            this.setFieldResult("input", "price", ok, ok ? "filled" : "failed");
            if (!ok) {
              if (!await this.retryFieldState(MP_STATE.FILLING_PRICE, "price", "Price not filled.")) return;
              break;
            }
          } else {
            this.setFieldResult("input", "price", false, "empty_price_value");
            if (!await this.retryFieldState(MP_STATE.FILLING_PRICE, "price", "Price value missing.")) return;
            break;
          }
          this.markFieldComplete("price");
          this.currentState = MP_STATE.FILLING_FUEL_TYPE;
          this.updateStatus("Price handled. Moving to Fuel Type...");
          break;
        }

        case MP_STATE.FILLING_FUEL_TYPE: {
          if (await this.advancePastCompleted("fuel_type", MP_STATE.FILLING_TRANSMISSION)) break;
          const detected = this.detectMarketplaceFields(["fuel_type"]);
          const val = this.getFuelTypeValue();
          if (detected.fuel_type.found) {
            this.appendAutomationLog("fill_attempt", "fuel_type", { value: val, target: detected.fuel_type.detail });
            const selection = await this.ensureDropdownCandidateSelection(["Fuel Type", "Fuel type", "Fuel"], "fuel_type", val);
            const ok = selection.ok;
            this.setFieldResult("dropdown", "fuel_type", ok, ok ? `selected_${selection.value}` : "selection_failed");
            if (!ok) {
              await this.failForwardField("fuel_type", "fuel_type_selection_not_confirmed", "dropdown");
              break;
            }
          } else {
            await this.failForwardField("fuel_type", "fuel_type_field_not_found", "dropdown");
            break;
          }
          this.markFieldComplete("fuel_type");
          await this.closeOpenDropdowns();
          this.currentState = MP_STATE.FILLING_TRANSMISSION;
          this.updateStatus("Fuel Type handled. Moving to Transmission...");
          break;
        }

        case MP_STATE.FILLING_TRANSMISSION: {
          if (await this.advancePastCompleted("transmission", MP_STATE.FILLING_DESCRIPTION)) break;
          const detected = this.detectMarketplaceFields(["transmission"]);
          const val = this.getTransmissionValue();
          if (detected.transmission.found) {
            this.appendAutomationLog("fill_attempt", "transmission", { value: val, target: detected.transmission.detail });
            const selection = await this.ensureDropdownCandidateSelection(["Transmission", "Transmission type"], "transmission", val);
            const ok = selection.ok;
            this.setFieldResult("dropdown", "transmission", ok, ok ? `selected_${selection.value}` : "selection_failed");
            if (!ok) {
              await this.failForwardField("transmission", "transmission_selection_not_confirmed", "dropdown");
              break;
            }
          } else {
            await this.failForwardField("transmission", "transmission_field_not_found", "dropdown");
            break;
          }
          this.markFieldComplete("transmission");
          await this.closeOpenDropdowns();
          this.currentState = MP_STATE.FILLING_DESCRIPTION;
          this.updateStatus("Transmission handled. Moving to Description...");
          break;
        }

        case MP_STATE.FILLING_DESCRIPTION: {
          if (await this.advancePastCompleted("description", MP_STATE.REVIEWING)) break;
          await this.closeOpenDropdowns();
          window.scrollBy(0, 450);
          await this.sleep(350);
          const detected = this.detectMarketplaceFields(["description"]);
          const val = this.getDescriptionValue();
          if (!String(val || "").trim()) {
            this.setFieldResult("input", "description", false, "empty_description_value");
            if (!await this.retryFieldState(MP_STATE.FILLING_DESCRIPTION, "description", "Description value missing.")) return;
            break;
          }
          if (detected.description.found) {
            this.appendAutomationLog("fill_attempt", "description", { value: val, target: detected.description.detail });
            const ok = await this.fillDescriptionField(detected.description.element, val);
            this.setFieldResult("input", "description", ok, ok ? "filled" : "failed");
            if (!ok) {
              if (!await this.retryFieldState(MP_STATE.FILLING_DESCRIPTION, "description", "Description not filled.")) return;
              break;
            }
          } else {
            const ok = await this.fillDescriptionField(null, val);
            this.setFieldResult("input", "description", ok, ok ? "filled_by_fallback" : "field_not_found");
            if (!ok) {
              if (!await this.retryFieldState(MP_STATE.FILLING_DESCRIPTION, "description", "Waiting for description field...")) return;
              break;
            }
          }
          this.markFieldComplete("description");
          this.currentState = MP_STATE.VERIFYING_FIELDS;
          this.updateStatus("Description handled. Verifying all Marketplace fields...");
          break;
        }

        case MP_STATE.VERIFYING_FIELDS: {
          const audit = await this.auditAndRepairMarketplaceForm();
          if (audit.complete) {
            this.reviewStartTime = null;
            this.currentState = MP_STATE.REVIEWING;
            this.updateStatus("All fields verified. Starting final review...");
            break;
          }

          if (this.formReviewRepairAttempts >= this.maxFormReviewRepairAttempts) {
            this.updateStatus(`Form still incomplete after repair: ${audit.missing.join(", ")}`, true);
            await this.reportToDjango("failed", {
              error: "Marketplace form fields still missing after automatic repair",
              missing_fields: audit.missing,
            });
            this.finish(false, "MARKETPLACE FORM INCOMPLETE", true);
            break;
          }

          this.updateStatus(`Rechecking repaired fields: ${audit.missing.join(", ")}`, true);
          await this.sleep(1200);
          break;
        }

        case MP_STATE.REVIEWING:
          if (!this.reviewStartTime) {
            this.reviewStartTime = Date.now();
            this.reviewDuration = 3000 + Math.random() * 2000;
          }
          {
            const elapsed = Date.now() - this.reviewStartTime;
            if (elapsed >= this.reviewDuration) {
              if (await this.blockPublishIfFormIncomplete()) break;
              this.retryCount = 0;
              this.submitAttemptCount = 0;
              this.publishAttemptCount = 0;
              this.currentState = MP_STATE.PUBLISHING;
              this.updateStatus("Review complete. Submitting and publishing...");
            } else {
              this.updateStatus(`Reviewing... ${Math.ceil((this.reviewDuration - elapsed) / 1000)}s`);
            }
          }
          break;

        case MP_STATE.PUBLISHING: {
          if (await this.blockPublishIfFormIncomplete()) break;
          
          this.updateStatus("Checking form for final submission...");
          const result = await this.publishListingStep();
          
          if (result.status === "published") {
            this.currentState = MP_STATE.CAPTURING_RESULT;
            this.updateStatus(`Published! ID: ${result.listing_id || "unknown"}`);
            await this.reportToDjango("published", {
              listing_id: result.listing_id || "",
              listing_url: result.listing_url || window.location.href,
            });
            this.finish(true);
            break;
          }

          if (result.status === "clicked_next") {
            this.submitAttemptCount += 1;
            if (this.submitAttemptCount > 7) {
              this.updateStatus("Form stuck on Next/Review step.", true);
              await this.reportToDjango("failed", { error: "Form stuck on Next/Review step after 7 attempts" });
              this.finish(false);
              break;
            }
            this.retryCount = 0;
            this.updateStatus(`Advancing form... (Attempt ${this.submitAttemptCount})`);
            break;
          }

          if (result.status === "clicked_publish") {
            this.publishAttemptCount += 1;
            if (this.publishAttemptCount > 5) {
              this.updateStatus("Publish button clicked but listing not confirmed.", true);
              await this.reportToDjango("failed", { error: "Publish clicked 5 times but no confirmation seen" });
              this.finish(false);
            } else {
              this.updateStatus("Publish clicked. Waiting for confirmation...");
            }
            break;
          }

          this.retryCount++;
          if (this.retryCount > this.maxRetries) {
            this.updateStatus("Submit/Publish button not found after filling form.", true);
            await this.reportToDjango("failed", { error: "Submit/Publish button not found after max retries" });
            this.finish(false);
          } else {
            this.updateStatus(`Searching for final buttons... ${this.retryCount}/${this.maxRetries}`);
          }
          break;
        }

        case MP_STATE.COMPLETED:
          this.stop();
          break;
      }
    } catch (err) {
      if (String(err?.message || "").toLowerCase().includes("extension context invalidated")) {
        this.updateStatus("Extension reloaded. Restarting...", true);
        this.stop();
        return;
      }
      console.error(`[Marketplace ${MP_VERSION}] Error:`, err);
      this.updateStatus(`Error: ${err.message}`, true);
      await this.reportToDjango("failed", { error: err.message });
    } finally {
      this.isBusy = false;
    }
  }

  finish(autoClose, message = "MARKETPLACE LISTING COMPLETE!", isError = false) {
    this.currentState = MP_STATE.COMPLETED;
    this.hasCompleted = true;
    this.stop();
    this.updateStatus(message, isError);
    if (this.sessionKey) sessionStorage.setItem(this.sessionKey, "done");
    if (autoClose) {
      setTimeout(() => window.close(), 3000);
    }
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
    this.getStorageLocal(["pageLoadDelayMs"], {}).then((res) => {
      const delay = Number(res.pageLoadDelayMs || 5000);
      setTimeout(() => {
        this.runStepByStep();
        this.watchTimer = setInterval(() => this.runStepByStep(), 1500);
        this.observer = new MutationObserver(() => this.runStepByStep());
        this.observer.observe(document.body, { childList: true, subtree: true });
      }, delay);
    });
  }
}

// Prototype-level compatibility guards so stale call sites never fail.
if (typeof MarketplaceVehicleLister.prototype.ensureAnyDropdownSelection !== "function") {
  MarketplaceVehicleLister.prototype.ensureAnyDropdownSelection = async function(labels, value, attempts = 3) {
    const names = Array.isArray(labels) ? labels : [labels];
    for (const name of names) {
      if (typeof this.ensureDropdownSelection === "function") {
        const ok = await this.ensureDropdownSelection(name, value, attempts);
        if (ok) return true;
      }
    }
    return false;
  };
}

if (typeof MarketplaceVehicleLister.prototype.ensureAnyDropDownSelection !== "function") {
  MarketplaceVehicleLister.prototype.ensureAnyDropDownSelection = function(...args) {
    return this.ensureAnyDropdownSelection(...args);
  };
}

if (typeof MarketplaceVehicleLister.prototype.ensurePAntPDroPPDownPSelection !== "function") {
  MarketplaceVehicleLister.prototype.ensurePAntPDroPPDownPSelection = function(...args) {
    return this.ensureAnyDropdownSelection(...args);
  };
}

if (typeof MarketplaceVehicleLister.prototype.waitForElement !== "function") {
  MarketplaceVehicleLister.prototype.waitForElement = async function(selectors, timeout = 10000, interval = 250) {
    const selectorList = Array.isArray(selectors) ? selectors : [selectors];
    const start = Date.now();
    while (Date.now() - start < timeout) {
      for (const sel of selectorList) {
        try {
          const matches = Array.from(document.querySelectorAll(sel));
          const visible = matches.find((el) => this.isVisible(el));
          if (visible) return visible;
        } catch (_) {}
      }
      await this.sleep(interval);
    }
    return null;
  };
}

function getMarketplaceVehicleBot() {
  if (window.__marketplaceVehicleListerBot) {
    return window.__marketplaceVehicleListerBot;
  }
  const bot = new MarketplaceVehicleLister();
  if (typeof bot.ensureAnyDropdownSelection !== "function") {
    bot.ensureAnyDropdownSelection = async (labels, value, attempts = 3) => {
      const names = Array.isArray(labels) ? labels : [labels];
      for (const name of names) {
        if (typeof bot.ensureDropdownSelection === "function") {
          const ok = await bot.ensureDropdownSelection(name, value, attempts);
          if (ok) return true;
        }
      }
      return false;
    };
  }
  // Runtime fallback for stale typoed method references from cached builds.
  if (typeof bot.ensurePAntPDroPPDownPSelection !== "function") {
    bot.ensurePAntPDroPPDownPSelection = (...args) => bot.ensureAnyDropdownSelection(...args);
  }
  if (typeof bot.ensureAnyDropDownSelection !== "function") {
    bot.ensureAnyDropDownSelection = (...args) => bot.ensureAnyDropdownSelection(...args);
  }
  window.__marketplaceVehicleListerBot = bot;
  return bot;
}

function startMarketplaceVehicleBot() {
  if (!window.location.href.includes("facebook.com/marketplace/create/vehicle")) {
    if (window.location.href.includes("facebook.com/marketplace")) {
      window.location.replace("https://www.facebook.com/marketplace/create/vehicle/");
    }
    return;
  }
  getMarketplaceVehicleBot().start();
}

try {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== "START_MARKETPLACE_AUTOFILL") return false;
    startMarketplaceVehicleBot();
    sendResponse({ ok: true });
    return true;
  });
} catch (_) {}

// Auto-start on Marketplace create vehicle page
if (window.location.href.includes("facebook.com/marketplace/create/vehicle")) {
  startMarketplaceVehicleBot();
}


