// extension/popup.js v16.1 - fixed groups + separate image URLs

const FIXED_GROUPS = [
  {
    group_id: "1494416699026734",
    group_name: "DhakaWheels Performance Series",
    group_url: "https://www.facebook.com/groups/1494416699026734/",
  },
  {
    group_id: "1525111035935268",
    group_name: "Drift&Drive-Start&Hit&Disappear",
    group_url: "https://www.facebook.com/groups/1525111035935268/",
  },
];

const DEFAULT_API_ENDPOINT = "http://127.0.0.1:8000";

function writePopupBootstrapError(message) {
  try {
    const body = document.body;
    if (!body) return;
    let shell = document.getElementById("bootstrap-error-shell");
    if (!shell) {
      shell = document.createElement("div");
      shell.id = "bootstrap-error-shell";
      shell.style.cssText = "position:fixed;inset:0;background:#111;color:#fff;padding:12px;font-family:system-ui,sans-serif;z-index:999999;";
      shell.innerHTML = '<div style="border:1px solid #444;background:#1f1f1f;border-radius:8px;padding:12px;"><div style="font-size:14px;font-weight:700;margin-bottom:8px;">Extension bootstrap error</div><div id="bootstrap-error-text" style="font-size:12px;white-space:pre-wrap;line-height:1.5;"></div></div>';
      body.prepend(shell);
    }
    const text = document.getElementById("bootstrap-error-text");
    if (text) text.textContent = String(message || "");
  } catch (_) {}
}

class GroupBlastManager {
  constructor() {
    this.groups = [];
    this.imageUrls = [];
    this.settings = {
      autoPost: false,
      autoClose: false,
      groupDelay: 8000,
      apiEndpoint: DEFAULT_API_ENDPOINT,
    };
    this.init().catch((error) => {
      console.error("[GroupBlast] Init failed:", error);
      writePopupBootstrapError(error?.message || String(error));
    });
  }

  normalizeGroup(rawGroup) {
    if (!rawGroup) return null;

    if (typeof rawGroup === "string") {
      return {
        group_id: null,
        group_name: "",
        group_url: rawGroup.trim(),
        tracking_url: "",
      };
    }

    const url = (rawGroup.group_url || rawGroup.url || "").trim();
    if (!url) return null;

    return {
      group_id: rawGroup.group_id || rawGroup.id || null,
      group_name: rawGroup.group_name || rawGroup.name || "",
      group_url: url,
      tracking_url: rawGroup.tracking_url || "",
      group_post_id: rawGroup.group_post_id || null,
    };
  }

  uniqueGroups(groups) {
    const seen = new Set();
    return (groups || [])
      .map((group) => this.normalizeGroup(group))
      .filter(Boolean)
      .filter((group) => {
        let key = group.group_url.replace(/[?#].*$/, "").replace(/\/+$/, "").toLowerCase();
        try {
          const parsed = new URL(group.group_url);
          const match = parsed.pathname.match(/\/groups\/([^/?#]+)/i);
          key = match?.[1] ? `group:${match[1].toLowerCase()}` : key;
        } catch (_) {}
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }

  async init() {
    const data = await chrome.storage.local.get([
      "fb_group_blast_settings",
      "fb_group_blast_groups",
    ]);

    this.settings = { ...this.settings, ...(data.fb_group_blast_settings || {}) };
    this.settings.apiEndpoint = DEFAULT_API_ENDPOINT;
    await chrome.storage.local.set({
      fb_group_blast_settings: { ...this.settings, apiEndpoint: DEFAULT_API_ENDPOINT },
    });
    this.groups = (data.fb_group_blast_groups || [])
      .map((group) => this.normalizeGroup(group))
      .filter(Boolean);

    if (this.groups.length === 0) {
      this.groups = FIXED_GROUPS.map((group) => this.normalizeGroup(group)).filter(Boolean);
      await this.saveGroups();
    }

    const mergedGroups = this.uniqueGroups([
      ...FIXED_GROUPS,
      ...this.groups,
    ]);
    if (mergedGroups.length !== this.groups.length) {
      this.groups = mergedGroups;
      await this.saveGroups();
    }

    const autoPost = document.getElementById("autoPost");
    const autoClose = document.getElementById("autoClose");
    const groupDelay = document.getElementById("groupDelay");
    const apiEndpoint = document.getElementById("apiEndpoint");
    const groupImageUrls = document.getElementById("groupImageUrls");
    if (autoPost) autoPost.checked = Boolean(this.settings.autoPost);
    if (autoClose) autoClose.checked = Boolean(this.settings.autoClose);
    if (groupDelay) groupDelay.value = Number(this.settings.groupDelay || 8000);
    if (apiEndpoint) {
      apiEndpoint.value = DEFAULT_API_ENDPOINT;
      apiEndpoint.disabled = true;
      apiEndpoint.title = "Locked to localhost for this installation";
    }

    this.renderGroups();
    this.setupUI();
  }

  async saveSettings() {
    this.settings.apiEndpoint = DEFAULT_API_ENDPOINT;
    await chrome.storage.local.set({ fb_group_blast_settings: this.settings });
  }

  async saveGroups() {
    await chrome.storage.local.set({ fb_group_blast_groups: this.groups });
  }

  getAutomationUrls(groups) {
    return groups
      .map((group) => this.normalizeGroup(group))
      .filter(Boolean)
      .map((group) => group.group_url);
  }

  normalizeImageUrls(urls) {
    return [...new Set((urls || [])
      .flatMap((u) => String(u || "").split(/(?=https?:\/\/)/i))
      .map((u) => String(u || "").trim().replace(/[)\].,;]+$/, ""))
      .filter((u) => /^https?:\/\//i.test(u)))];
  }

  isLikelyImageUrl(url) {
    return /res\.cloudinary\.com|\/image\/upload\/|\.(?:jpe?g|png|webp|gif)(?:[?#].*)?$/i.test(String(url || "").trim());
  }

  stripImageUrlsFromCaption(caption, urls = []) {
    const imageUrls = this.normalizeImageUrls(urls);
    let text = String(caption || "");
    for (const url of imageUrls) {
      text = text.split(url).join("");
    }
    text = text.replace(/https?:\/\/[^\s]+/g, (match) => {
      return this.isLikelyImageUrl(match) ? "" : match;
    });
    return text
      .replace(/^\s*image urls?\s*:?\s*$/gim, "")
      .replace(/^\s*(images?|photos?|media)\s*:?\s*$/gim, "")
      .replace(/\r/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  extractImageUrlsFromText(text) {
    const urls = String(text || "").match(/https?:\/\/[^\s]+/g) || [];
    return this.normalizeImageUrls(urls.filter((url) => this.isLikelyImageUrl(url)));
  }

  buildCaption(data) {
    if (!data) return "";
    const candidates = [
      data.caption_preview,
      data.caption,
      data.group_post_text,
      data.content_post,
      data.fb_post,
      data.marketplace_copy,
      data.description,
      data.title,
    ];
    const base = candidates
      .map((value) => String(value || "").trim())
      .find((value) => value.length > 5) || candidates.find(v => String(v || "").trim().length > 0) || "";
      
    const stripped = this.stripImageUrlsFromCaption(base, this.extractImageUrls(data));
    if (stripped && stripped.length > 2) return stripped;
    
    // If stripped is empty but base has content, return base (maybe it's just URLs which is fine)
    if (base && base.trim().length > 0) return base.trim();

    const summaryParts = [
      data.vehicle_summary,
      data.year,
      data.make,
      data.model,
      data.location,
      data.price,
    ].map((value) => String(value || "").trim()).filter(Boolean);
    
    const summary = summaryParts.join(" | ");
    return summary || "Vehicle ID: " + (data.automobile_id || "Unknown");
  }

  getCaptionSource(data) {
    if (String(data?.caption_source || "").trim()) return String(data.caption_source).trim();
    const fields = [
      ["caption_preview", data?.caption_preview],
      ["caption", data?.caption],
      ["group_post_text", data?.group_post_text],
      ["content_post", data?.content_post],
      ["fb_post", data?.fb_post],
      ["marketplace_copy", data?.marketplace_copy],
      ["description", data?.description],
      ["title", data?.title],
    ];
    for (const [name, value] of fields) {
      if (String(value || "").trim()) return name;
    }
    const summaryParts = [
      data?.vehicle_summary,
      data?.year,
      data?.make,
      data?.model,
      data?.location,
      data?.price,
    ].map((value) => String(value || "").trim()).filter(Boolean);
    return summaryParts.length > 0 ? "vehicle_summary" : "none";
  }

  getMarketplaceSource(data) {
    const fields = [
      ["marketplace_copy", data?.marketplace_copy],
      ["description", data?.description],
      ["marketplace_title", data?.marketplace_title],
      ["title", data?.title],
    ];
    for (const [name, value] of fields) {
      if (String(value || "").trim()) return name;
    }
    const summaryParts = [
      data?.vehicle_summary,
      data?.year,
      data?.make,
      data?.model,
      data?.location,
      data?.price,
    ].map((value) => String(value || "").trim()).filter(Boolean);
    return summaryParts.length > 0 ? "vehicle_summary" : "none";
  }

  extractImageUrls(data) {
    const urls = [];
    const src = data?.automobile && typeof data.automobile === "object" ? data.automobile : {};
    const addUrls = (value) => {
      if (!value) return;
      if (Array.isArray(value)) urls.push(...value);
      else urls.push(value);
    };
    addUrls(data.thumbnail_url);
    addUrls(data.thumbnail_urls);
    addUrls(data.media_url);
    addUrls(data.media_urls);
    addUrls(data.image_url);
    addUrls(data.image);
    addUrls(data.primary_image_url);
    addUrls(data.image_urls);
    addUrls(data.all_image_urls);
    addUrls(data.images);
    addUrls(src.thumbnail_url);
    addUrls(src.thumbnail_urls);
    addUrls(src.media_url);
    addUrls(src.media_urls);
    addUrls(src.image_url);
    addUrls(src.image);
    addUrls(src.primary_image_url);
    addUrls(src.image_urls);
    addUrls(src.all_image_urls);
    addUrls(src.images);
    addUrls(src.front_view_image_url);
    addUrls(src.rear_view_image_url);
    addUrls(src.interior_view_image_url);
    addUrls(src.exterior_view_image_url);
    const captionUrls = String(data.caption || "").match(/https?:\/\/[^\s]+/g) || [];
    urls.push(...captionUrls.filter((url) => this.isLikelyImageUrl(url)));
    return this.normalizeImageUrls(urls);
  }

  getGroupImageUrlsFromField() {
    const field = document.getElementById("groupImageUrls");
    return this.normalizeImageUrls(String(field?.value || "").split(/[\n,]+/));
  }

  setGroupImageUrls(urls) {
    const cleanUrls = this.normalizeImageUrls(urls);
    const field = document.getElementById("groupImageUrls");
    if (field) field.value = cleanUrls.join("\n");
    this.renderGroupImagePreview(cleanUrls);
    return cleanUrls;
  }

  renderGroupImagePreview(urls) {
    const preview = document.getElementById("groupImagePreview");
    if (!preview) return;
    preview.innerHTML = "";
    const cleanUrls = this.normalizeImageUrls(urls);
    cleanUrls.slice(0, 8).forEach((url, index) => {
      const card = document.createElement("div");
      card.style.cssText = "border:1px solid #444;background:#181818;border-radius:4px;overflow:hidden;min-height:54px;";
      const img = document.createElement("img");
      img.src = url;
      img.alt = `Group image ${index + 1}`;
      img.style.cssText = "width:100%;height:54px;object-fit:cover;display:block;";
      img.onerror = () => {
        card.textContent = `Image ${index + 1} failed`;
        card.style.cssText += "color:#fca5a5;font-size:10px;padding:6px;";
      };
      card.appendChild(img);
      preview.appendChild(card);
    });
  }

  async fetchFromDjango() {
    const autoId = document.getElementById("autoId").value.trim();
    if (!autoId) {
      this.setStatus("error", "Enter an automobile ID first.");
      return;
    }

    this.setStatus("success", "Fetching blast data...");

    try {
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const fetchJsonWithRetry = async (endpoint, label, attempts = 4) => {
        let lastError = null;
        for (let attempt = 1; attempt <= attempts; attempt += 1) {
          try {
            const res = await fetch(endpoint, { credentials: "include" });
            if (res.ok) {
              return { response: res, data: await res.json() };
            }
            const body = (await res.text()).trim();
            if (res.status === 429) {
              const retryAfter = Number(res.headers.get("retry-after") || "0");
              const matchedSeconds = Number((body.match(/available in\s+(\d+)\s+seconds/i) || [])[1] || 0);
              const waitSeconds = Number.isFinite(retryAfter) && retryAfter > 0
                ? retryAfter
                : (matchedSeconds > 0 ? matchedSeconds : Math.ceil(Math.min(30, attempt * attempt * 5)));
              const waitMs = waitSeconds * 1000;
              lastError = new Error(`${label} HTTP 429: ${body.slice(0, 500) || "throttled"}; retrying in ${Math.ceil(waitMs / 1000)}s`);
              await sleep(waitMs);
              continue;
            }
            lastError = new Error(`${label} HTTP ${res.status}${body ? `: ${body.slice(0, 500)}` : ""}`);
          } catch (error) {
            lastError = error;
          }
          if (attempt < attempts) {
            await sleep(800 * attempt);
          }
        }
        throw lastError || new Error(`${label} fetch failed`);
      };

      const apiBases = [
        this.settings.apiEndpoint,
        "http://127.0.0.1:8000",
        "http://localhost:8000",
      ];
      const normalizedBases = [...new Set(apiBases.map((base) => String(base || "").trim().replace(/\/+$/, "")).filter(Boolean))];
      const endpoints = [];
      for (const base of normalizedBases) {
        endpoints.push(`${base}/api/automobile/${autoId}/posting-content/`);
        endpoints.push(`${base}/api/automobile/${autoId}/group-package-copy/`);
        endpoints.push(`${base}/api/automobile/${autoId}/group-package/`);
        endpoints.push(`${base}/api/automobile/${autoId}/blast-data/`);
        endpoints.push(`${base}/api/automobile/${autoId}/marketplace-blast/`);
        endpoints.push(`${base}/api/automobile/${autoId}/marketplace-cached-blast/`);
      }

      let response = null;
      let data = null;
      let lastError = null;

      for (const endpoint of endpoints) {
        try {
          const fetched = await fetchJsonWithRetry(endpoint, "Blast");
          response = fetched.response;
          data = fetched.data;
          break;
        } catch (error) {
          lastError = error;
        }
      }

      if (!response || !data) {
        throw lastError || new Error("Fetch failed");
      }

      const responseBase = new URL(response.url).origin;
      this.lastFetchedEndpoint = response.url;
      if (responseBase && responseBase !== this.settings.apiEndpoint.replace(/\/+$/, "")) {
        this.settings.apiEndpoint = responseBase;
        await chrome.storage.local.set({
          fb_group_blast_settings: this.settings,
        });
      }
      const fallbackCaption = [
        data?.caption_preview,
        data?.caption,
        data?.group_post_text,
        data?.active_caption,
        data?.preview_caption,
        data?.vehicle_summary,
        data?.title,
        data?.description,
      ].map((value) => String(value || "").trim()).find((value) => value.length > 0) || "";
      const caption = this.buildCaption(data) || this.stripImageUrlsFromCaption(fallbackCaption, this.extractImageUrls(data));
      const imageUrls = this.extractImageUrls(data);
      this.imageUrls = imageUrls;
      this.setGroupImageUrls(imageUrls);
      this.lastFetchedPayload = data;
      this.lastFetchedCaption = caption;
      this.lastFetchedCaptionSource = this.getCaptionSource(data);

      document.getElementById("preview").value = caption;
      const captionSourceEl = document.getElementById("captionSourceDebug");
      if (captionSourceEl) {
        captionSourceEl.textContent = `Caption source: ${this.lastFetchedCaptionSource} | chars: ${caption.length} | endpoint: ${new URL(response.url).pathname}`;
      }
      if (!caption.trim()) {
        console.warn("[GroupBlast] Empty caption after fetch", {
          automobile_id: autoId,
          source: this.lastFetchedCaptionSource,
          payload_keys: Object.keys(data || {}),
        });
      }

      // Store image URLs separately for the content script
      await chrome.storage.local.set({
        activeImageUrls: imageUrls,
        activeCaptionPayload: data,
      });

      if (Array.isArray(data.groups) && data.groups.length > 0) {
        this.groups = this.uniqueGroups([
          ...FIXED_GROUPS,
          ...data.groups,
        ]);
        await this.saveGroups();
        this.renderGroups();
      }

      this.setStatus("success", `Content ready. Loaded ${this.groups.length} DB groups. Images: ${imageUrls.length}`);
    } catch (error) {
      const bodyHint = error?.message && error.message !== "Fetch failed"
        ? ` | ${error.message}`
        : "";
      this.setStatus("error", `Fetch failed:${bodyHint}`);
    }
  }
  

  /**/
  /*
  async startAutomation(groups) {
    const urls = this.getAutomationUrls(groups);
    const caption = document.getElementById("preview").value.trim();

    if (!caption) {
      this.setStatus("error", "No caption to paste.");
      return;
    }

    if (urls.length === 0) {
      this.setStatus("error", "No group URLs available.");
      return;
    }

    const sessionId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const expiresAt = Date.now() + 15 * 60 * 1000;

    await chrome.storage.local.set({
      autoPasteActive: true,
      activeCaption: caption,
      autoPostEnabled: document.getElementById("autoPost").checked,
      autoCloseEnabled: document.getElementById("autoClose").checked,
      pageLoadDelayMs: Number(document.getElementById("groupDelay").value || 8000),
      activeSessionId: sessionId,
      sessionExpiresAt: expiresAt,
    });

    this.setStatus("success", `Opening ${urls.length} groups sequentially...`);

    // Open tabs one by one
    urls.forEach((url, i) => {
      chrome.tabs.create({ url, active: (i === 0) });
    });
    
    this.setStatus("success", `Launched ${urls.length} groups!`);
  }
  */
  
  /*
  // popup.js: instead of opening all tabs at once
  async startAutomation(groups) {
    const urls = this.getAutomationUrls(groups);
    // ... existing session setup ...

    // Store queue in chrome.storage, background.js processes it one at a time
    await chrome.storage.local.set({
      blastQueue: urls,
      blastQueueIndex: 0,
      blastInterTabDelayMs: Number(document.getElementById("groupDelay").value || 8000),
    });

    // Open just the first tab — background.js opens next after each completes
    chrome.tabs.create({ url: urls[0], active: true });
    this.setStatus("success", `Started blast. Tab 1/${urls.length}`);
  }
  */

  async startAutomation(groups) {
    const urls = this.getAutomationUrls(groups);
    let caption = document.getElementById('preview').value.trim()
      || String(this.lastFetchedCaption || "").trim()
      || String(this.lastFetchedPayload?.active_caption || this.lastFetchedPayload?.caption_preview || this.lastFetchedPayload?.caption || "").trim();

    if (urls.length === 0) {
      this.setStatus("error", "No Facebook group URLs available. Add groups or fetch from Django first.");
      return;
    }

    if (!caption) {
      const autoId = document.getElementById("autoId").value.trim();
      if (autoId) {
        this.setStatus("success", "No caption loaded. Fetching content first...");
        await this.fetchFromDjango();
        caption = document.getElementById('preview').value.trim()
          || String(this.lastFetchedCaption || "").trim()
          || String(this.lastFetchedPayload?.active_caption || this.lastFetchedPayload?.caption_preview || this.lastFetchedPayload?.caption || "").trim();
      }
    }

    if (!caption) {
      this.setStatus("error", "No caption to paste. Click Fetch Content first or enter an Automobile ID.");
      return;
    }

    const existing = await chrome.storage.local.get(["activeImageUrls"]);
    const fieldImageUrls = this.getGroupImageUrlsFromField();
    const imageUrls = (this.imageUrls && this.imageUrls.length > 0)
      ? this.imageUrls
      : (Array.isArray(existing.activeImageUrls) ? existing.activeImageUrls : []);
    const normalizedImageUrls = this.normalizeImageUrls([
      ...fieldImageUrls,
      ...imageUrls,
      ...this.extractImageUrlsFromText(caption),
    ]);
    this.imageUrls = normalizedImageUrls;
    this.setGroupImageUrls(normalizedImageUrls);
    const finalCaption = this.stripImageUrlsFromCaption(caption, normalizedImageUrls);

    await chrome.storage.local.set({
      autoPasteActive: true,
      activeCaption: finalCaption,
      autoPostEnabled: true,
      autoCloseEnabled: document.getElementById('autoClose').checked,
      activeSessionId: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      sessionExpiresAt: Date.now() + 60 * 60 * 1000, // 1 hour
      activeImageUrls: normalizedImageUrls,
      pageLoadDelayMs: 500,
    });

    try {
      this.setStatus("success", `Starting blast for ${urls.length} group(s)...`);
      const response = await new Promise((resolve, reject) => {
        chrome.runtime.sendMessage({ type: 'START_BLAST', urls, force: true, concurrent: true }, (res) => {
          const err = chrome.runtime.lastError;
          if (err) reject(new Error(err.message));
          else resolve(res);
        });
      });

      if (!response?.ok) {
        throw new Error(response?.error || "Background did not start the blast.");
      }

      this.setStatus('success', `Opened ${response.started || urls.length} group tab(s). All will run with preview-gated posting.`);
    } catch (error) {
      this.setStatus("error", `Blast failed: ${error.message}`);
    }
  }


  renderGroups() {
    const container = document.getElementById("groupsList");
    if (!container) return;

    container.innerHTML = "";

    this.groups.forEach((group) => {
      const div = document.createElement("div");
      div.className = "group-item";

      const label = group.group_name ? `${group.group_name} | ${group.group_url}` : group.group_url;
      div.innerHTML = `<input type="text" value="${label}" readonly><button class="btn-danger remove-btn">✕</button>`;

      div.querySelector(".remove-btn").onclick = async () => {
        this.groups = this.groups.filter((item) => item.group_url !== group.group_url);
        await this.saveGroups();
        this.renderGroups();
      };

      container.appendChild(div);
    });

    document.getElementById("groupCount").textContent = `${this.groups.length} groups`;
  }

  setStatus(type, message) {
    const status = document.getElementById("status");
    if (!status) return;
    status.textContent = message;
    status.className = type;
  }

  async pasteToActiveTab() {
    const caption = document.getElementById("preview").value.trim()
      || String(this.lastFetchedCaption || "").trim()
      || String(this.lastFetchedPayload?.active_caption || this.lastFetchedPayload?.caption_preview || this.lastFetchedPayload?.caption || "").trim();
    if (!caption) {
      this.setStatus("error", "No caption to send.");
      return;
    }

    const existing = await chrome.storage.local.get(["activeImageUrls"]);
    const fieldImageUrls = this.getGroupImageUrlsFromField();
    const imageUrls = (this.imageUrls && this.imageUrls.length > 0)
      ? this.imageUrls
      : (Array.isArray(existing.activeImageUrls) ? existing.activeImageUrls : []);
    const normalizedImageUrls = this.normalizeImageUrls([
      ...fieldImageUrls,
      ...imageUrls,
      ...this.extractImageUrlsFromText(caption),
    ]);
    this.imageUrls = normalizedImageUrls;
    this.setGroupImageUrls(normalizedImageUrls);
    const finalCaption = this.stripImageUrlsFromCaption(caption, normalizedImageUrls);

    const sessionId = `${Date.now()}-manual`;
    await chrome.storage.local.set({
      autoPasteActive: true,
      activeCaption: finalCaption,
      autoPostEnabled: true,
      autoCloseEnabled: false,
      pageLoadDelayMs: 0,
      activeSessionId: sessionId,
      sessionExpiresAt: Date.now() + 2 * 60 * 1000,
      activeImageUrls: normalizedImageUrls,
    });

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      await chrome.tabs.reload(tab.id);
      this.setStatus("success", "Reloaded active Facebook tab for paste.");
    }
  }

  async loadFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      document.getElementById("preview").value = text;
      this.setStatus("success", "Loaded caption from clipboard.");
    } catch (error) {
      this.setStatus("error", `Clipboard failed: ${error.message}`);
    }
  }

  async testConnection() {
    const baseUrl = this.settings.apiEndpoint.replace(/\/+$/, "");
    try {
      const res = await fetch(`${baseUrl}/api/automobile/groups/`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      this.setStatus("success", "Backend connection OK.");
    } catch (error) {
      this.setStatus("error", `Connection failed: ${error.message}`);
    }
  }

  bindEnterToFetch(inputId, fetchFn) {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.addEventListener("keydown", async (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      try {
        await fetchFn.call(this);
      } catch (error) {
        console.error(`[Popup] Enter fetch failed for ${inputId}:`, error);
      }
    });
  }

  setupUI() {
    const fetchData = document.getElementById("fetchData");
    const openTwoGroups = document.getElementById("openTwoGroups");
    const openGroups = document.getElementById("openGroups");
    const pasteToActive = document.getElementById("pasteToActive");
    const reloadClipboard = document.getElementById("reloadClipboard");
    const testConnection = document.getElementById("testConnection");
    const addGroup = document.getElementById("addGroup");
    const clearAllGroups = document.getElementById("clearAllGroups");
    const autoPost = document.getElementById("autoPost");
    const autoClose = document.getElementById("autoClose");
    const groupDelay = document.getElementById("groupDelay");
    const apiEndpoint = document.getElementById("apiEndpoint");
    this.bindEnterToFetch("autoId", this.fetchFromDjango);
    this.bindEnterToFetch("mpAutoId", this.fetchVehicleData);

    if (fetchData) fetchData.onclick = () => this.fetchFromDjango();
    if (openTwoGroups) openTwoGroups.onclick = () => {
      const fallbackGroups = this.uniqueGroups([
        ...FIXED_GROUPS,
        ...(this.groups || []),
      ]).slice(0, 2);
      return this.startAutomation(fallbackGroups);
    };
    if (openGroups) openGroups.onclick = () => {
      const groups = this.uniqueGroups([
        ...FIXED_GROUPS,
        ...(this.groups || []),
      ]);
      return this.startAutomation(groups);
    };
    if (pasteToActive) pasteToActive.onclick = () => this.pasteToActiveTab();
    if (reloadClipboard) reloadClipboard.onclick = () => this.loadFromClipboard();
    if (testConnection) testConnection.onclick = () => this.testConnection();
    if (groupImageUrls) {
      groupImageUrls.oninput = () => {
        this.imageUrls = this.getGroupImageUrlsFromField();
        this.renderGroupImagePreview(this.imageUrls);
      };
    }

    if (addGroup) addGroup.onclick = async () => {
      const input = document.getElementById("newGroupUrl");
      const normalized = this.normalizeGroup(input.value);

      if (!normalized) return;
      if (this.groups.some((group) => group.group_url === normalized.group_url)) return;

      this.groups.push(normalized);
      await this.saveGroups();
      this.renderGroups();
      input.value = "";
    };

    if (clearAllGroups) clearAllGroups.onclick = async () => {
      this.groups = [];
      await this.saveGroups();
      this.renderGroups();
    };

    if (autoPost) autoPost.onchange = async (event) => {
      this.settings.autoPost = event.target.checked;
      await this.saveSettings();
    };

    if (autoClose) autoClose.onchange = async (event) => {
      this.settings.autoClose = event.target.checked;
      await this.saveSettings();
    };

    if (groupDelay) groupDelay.onchange = async (event) => {
      this.settings.groupDelay = Number(event.target.value || 8000);
      await this.saveSettings();
    };

    if (apiEndpoint) apiEndpoint.onchange = async (event) => {
      event.target.value = DEFAULT_API_ENDPOINT;
      this.settings.apiEndpoint = DEFAULT_API_ENDPOINT;
      await this.saveSettings();
    };

    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll(".tab-btn, .tab-content").forEach((el) => el.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById(btn.dataset.tab).classList.add("active");
      };
    });
  }
}

// ═══════════════════════════════════════════════════════════════
// 🛒 MARKETPLACE BLAST MANAGER
// ═══════════════════════════════════════════════════════════════

class MarketplaceBlastManager {
  constructor() {
    this.settings = {
      apiEndpoint: DEFAULT_API_ENDPOINT,
    };
    this.vehicleData = null;
    this.init().catch((error) => {
      console.error("[Marketplace] Init failed:", error);
      writePopupBootstrapError(error?.message || String(error));
    });
  }

  async init() {
    const data = await chrome.storage.local.get(["fb_group_blast_settings"]);
    this.settings = { ...this.settings, ...(data.fb_group_blast_settings || {}) };
    this.settings.apiEndpoint = DEFAULT_API_ENDPOINT;
    await chrome.storage.local.set({
      fb_group_blast_settings: { ...this.settings, apiEndpoint: DEFAULT_API_ENDPOINT },
    });
    this.setupUI();
  }

  getApiBase() {
    return this.settings.apiEndpoint.replace(/\/+$/, "");
  }

  setMpStatus(type, message) {
    const status = document.getElementById("mpStatus");
    if (!status) return;
    status.textContent = message;
    status.style.background = type === "error" ? "#7f1d1d" : type === "success" ? "#15803d" : "#333";
  }

  normalizeVehicleData(data) {
    const pickFirst = (...values) => {
      for (const v of values) {
        if (v !== undefined && v !== null && String(v).trim() !== "") return v;
      }
      return "";
    };
    const splitUrls = (value) => {
      if (Array.isArray(value)) return value;
      if (typeof value === "string") return value.split(/[\n,]+/);
      return value ? [value] : [];
    };
    const extractMileageFromText = (rawText) => {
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
    };

    const src = data?.automobile && typeof data.automobile === "object" ? data.automobile : {};
    const inferFromText = (titleText, descriptionText) => {
      const text = `${titleText || ""}\n${descriptionText || ""}`;
      const out = {
        location: "",
        make: "",
        model: "",
        price: "",
        year: "",
        vehicle_type: "",
        mileage: "",
        body_style: "",
        condition: "",
        fuel_type: "",
        transmission: "",
      };

      const year = text.match(/\b(19\d{2}|20\d{2})\b/);
      if (year) out.year = year[1];

      const normalizePrice = (rawValue) => {
        const raw = String(rawValue || "").toLowerCase();
        const numeric = Number(raw.replace(/[^\d.]/g, ""));
        if (!Number.isFinite(numeric)) return "";
        if (/\b(?:lac|lakh)\b/.test(raw)) return String(Math.round(numeric * 100000));
        if (/\bcrore\b/.test(raw)) return String(Math.round(numeric * 10000000));
        return String(Math.round(numeric));
      };
      const price =
        text.match(/\b(?:price|asking price|asking|ask|tk|bdt|usd)\s*(?:[:=\-]|is)?\s*(?:\u09f3|\$)?\s*([0-9][0-9,\.\s]{1,}\s*(?:lac|lakh|crore)?)/i) ||
        text.match(/(?:\u09f3|\$)\s*([0-9][0-9,\.\s]{2,})/) ||
        text.match(/\b([0-9]+(?:\.[0-9]+)?)\s*(?:lac|lakh|crore)\b/i);
      if (price) out.price = normalizePrice(price[1]);

      const location = text.match(/(?:location|city|area)\s*[:\-]\s*([A-Za-z0-9 ,\-]{2,60})/i);
      if (location) out.location = location[1].trim();

      const vt = text.match(/\b(sedan|suv|hatchback|truck|van|pickup|coupe|wagon|crossover|microbus)\b/i);
      if (vt) {
        const value = vt[1].replace(/\b\w/g, (c) => c.toUpperCase());
        out.vehicle_type = value;
        out.body_style = value;
      }

      out.mileage = extractMileageFromText(text);

      const condition = text.match(/\b(new|used|like new|excellent|good|fair|reconditioned)\b/i);
      if (condition) out.condition = condition[1].replace(/\b\w/g, (c) => c.toUpperCase());

      const fuel = text.match(/\b(petrol|gasoline|diesel|hybrid|electric|octane|cng|lpg)\b/i);
      if (fuel) out.fuel_type = fuel[1].replace(/\b\w/g, (c) => c.toUpperCase());

      const transmission = text.match(/\b(automatic|auto|manual|cvt)\b/i);
      if (transmission) out.transmission = transmission[1].toLowerCase() === "auto" ? "Automatic" : transmission[1].replace(/\b\w/g, (c) => c.toUpperCase());

      const mm = text.match(/\b(?:19\d{2}|20\d{2})\s+([A-Za-z]+)\s+([A-Za-z0-9\-]+)/i);
      if (mm) {
        out.make = mm[1].replace(/\b\w/g, (c) => c.toUpperCase());
        out.model = mm[2].replace(/\b\w/g, (c) => c.toUpperCase());
      } else {
        const mk = text.match(/\bmake\s*[:\-]\s*([A-Za-z0-9\- ]{2,40})/i);
        const md = text.match(/\bmodel\s*[:\-]\s*([A-Za-z0-9\- ]{1,40})/i);
        if (mk) out.make = mk[1].trim().replace(/\b\w/g, (c) => c.toUpperCase());
        if (md) out.model = md[1].trim().replace(/\b\w/g, (c) => c.toUpperCase());
      }

      return out;
    };

    const toAbsolute = (rawUrl) => {
      const url = String(rawUrl || "").trim();
      if (!url) return "";
      if (/^https?:\/\//i.test(url)) return url;
      if (url.startsWith("/")) return `${this.getApiBase()}${url}`;
      return `${this.getApiBase()}/${url.replace(/^\/+/, "")}`;
    };

    const image_urls = [
      ...splitUrls(data?.image_urls),
      ...splitUrls(src?.image_urls),
      ...splitUrls(data?.images),
      ...splitUrls(data?.photo_urls),
      data?.image_url,
      data?.image,
      src?.image_url,
      src?.image,
      data?.primary_image_url,
      src?.primary_image_url,
    ]
      .filter(Boolean)
      .map((u) => toAbsolute(u));

    const title = pickFirst(data?.marketplace_title, data?.title, src?.marketplace_title, src?.title);
    // Keep exact base description first, then marketplace copy fallback.
    const description = pickFirst(data?.description, src?.description, data?.marketplace_copy, src?.marketplace_copy);
    const inferred = inferFromText(title, description);
    const directMileage = pickFirst(data?.mileage, src?.mileage, data?.odometer, src?.odometer);
    let finalMileage = String(directMileage || "").trim().replace(/[^\d]/g, "");
    
    // If direct mileage is empty, "0", or very low, try to infer from text
    if (!finalMileage || finalMileage === "0" || Number(finalMileage) < 100) {
      const inferredMileage = extractMileageFromText(`${title}\n${description}`);
      if (inferredMileage && Number(inferredMileage) > (Number(finalMileage) || 0)) {
        finalMileage = inferredMileage;
      }
    }

    return {
      ...data,
      title,
      description,
      location: pickFirst(data?.location, src?.location, data?.city, src?.city, inferred.location, "Dhaka, Bangladesh"),
      make: pickFirst(data?.make, src?.make, data?.car_make, src?.car_make, data?.brand, src?.brand, inferred.make),
      model: pickFirst(data?.model, src?.model, data?.car_model, src?.car_model, inferred.model),
      price: pickFirst(data?.price, src?.price, data?.asking_price, src?.asking_price, inferred.price),
      vehicle_type: pickFirst(data?.vehicle_type, src?.vehicle_type, data?.category, src?.category, inferred.vehicle_type, "Car/Van"),
      year: pickFirst(data?.year, src?.year, data?.model_year, src?.model_year, inferred.year),
      mileage: finalMileage || "0",
      body_style: pickFirst(data?.body_style, src?.body_style, inferred.body_style, "Small car"),
      condition: pickFirst(data?.condition, src?.condition, data?.vehicle_condition, src?.vehicle_condition, inferred.condition, "Excellent"),
      fuel_type: pickFirst(data?.fuel_type, src?.fuel_type, data?.marketplace_fuel_type, src?.marketplace_fuel_type, inferred.fuel_type, "Petrol"),
      transmission: pickFirst(data?.transmission, src?.transmission, data?.marketplace_transmission, src?.marketplace_transmission, inferred.transmission, "Automatic transmission"),
      image_urls: [...new Set(image_urls.map((u) => String(u).trim()).filter(Boolean))],
      api_endpoint: this.getApiBase(),
    };
  }

  renderMarketplaceImagePreview(urls) {
    const preview = document.getElementById("mpImagePreview");
    if (!preview) return;
    preview.innerHTML = "";
    const cleanUrls = [...new Set((urls || [])
      .map((u) => String(u || "").trim())
      .filter((u) => /^https?:\/\//i.test(u)))];
    cleanUrls.slice(0, 8).forEach((url, index) => {
      const card = document.createElement("div");
      card.style.cssText = "border:1px solid #444;background:#181818;border-radius:4px;overflow:hidden;min-height:54px;";
      const img = document.createElement("img");
      img.src = url;
      img.alt = `Marketplace image ${index + 1}`;
      img.style.cssText = "width:100%;height:54px;object-fit:cover;display:block;";
      img.onerror = () => {
        card.textContent = `Image ${index + 1} failed`;
        card.style.cssText += "color:#fca5a5;font-size:10px;padding:6px;";
      };
      card.appendChild(img);
      preview.appendChild(card);
    });
  }

  async fetchVehicleData() {
    const autoId = document.getElementById("mpAutoId").value.trim();
    if (!autoId) {
      this.setMpStatus("error", "Enter an automobile ID first.");
      return;
    }

    const baseUrl = this.getApiBase();
    const blastEndpoint = `${baseUrl}/api/automobile/${autoId}/blast-data/`;
    const marketplaceBlastEndpoint = `${baseUrl}/api/automobile/${autoId}/marketplace-blast/`;
    const cachedMarketplaceBlastEndpoint = `${baseUrl}/api/automobile/${autoId}/marketplace-cached-blast/`;
    const detailEndpoint = `${baseUrl}/api/automobile/${autoId}/`;
    this.setMpStatus("success", "Fetching vehicle data...");

    try {
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const numericText = (value, fallback = "0") => {
        const raw = String(value ?? "").trim();
        const match = raw.match(/-?\d+/);
        return match ? match[0] : fallback;
      };
      const fetchJsonWithRetry = async (endpoint, label, attempts = 4) => {
        let lastError = null;
        for (let attempt = 1; attempt <= attempts; attempt += 1) {
          try {
            const res = await fetch(endpoint, { credentials: "include" });
            if (res.ok) {
              return await res.json();
            }
            const body = (await res.text()).trim();
            if (res.status === 429) {
              const retryAfter = Number(res.headers.get("retry-after") || "0");
              const waitMs = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : Math.min(30000, 1000 * attempt * attempt * 5);
              lastError = new Error(`${label} HTTP 429: ${body.slice(0, 500) || "throttled"}; retrying in ${Math.ceil(waitMs / 1000)}s`);
              await sleep(waitMs);
              continue;
            }
            lastError = new Error(`${label} HTTP ${res.status}${body ? `: ${body.slice(0, 500)}` : ""}`);
          } catch (error) {
            lastError = error;
          }
          if (attempt < attempts) {
            await sleep(800 * attempt);
          }
        }
        throw lastError || new Error(`${label} fetch failed`);
      };

      let blastData = null;
      let lastBlastError = null;

      for (const [endpoint, label] of [
        [blastEndpoint, "Marketplace blast"],
        [marketplaceBlastEndpoint, "Marketplace blast fallback"],
        [cachedMarketplaceBlastEndpoint, "Cached marketplace blast"],
      ]) {
        try {
          blastData = await fetchJsonWithRetry(endpoint, label);
          if (blastData) break;
        } catch (error) {
          lastBlastError = error;
        }
      }

      if (!blastData) {
        throw lastBlastError || new Error("Marketplace blast fetch failed");
      }

      let detailData = {};
      try {
        detailData = await fetchJsonWithRetry(detailEndpoint, "Detail", 2);
      } catch (_) {
        detailData = {};
      }

      const merged = {
        ...detailData,
        ...blastData,
        automobile: {
          ...(detailData.automobile || {}),
          ...(blastData.automobile || {}),
        },
      };

      this.vehicleData = this.normalizeVehicleData(merged);

      // Force defaults as requested
      this.vehicleData.vehicle_type = "Car/Van";
      this.vehicleData.location = "Dhaka, Bangladesh";
      this.vehicleData.mileage = numericText(this.vehicleData.mileage, "0");
      this.vehicleData.body_style = this.vehicleData.body_style || this.vehicleData.body_type || "Small car";
      this.vehicleData.condition = "Excellent";
      this.vehicleData.transmission = "Automatic transmission";
      this.vehicleData.year = numericText(this.vehicleData.year, "");
      this.vehicleData.price = numericText(this.vehicleData.price, "");
      this.lastFetchedVehiclePayload = merged;

      document.getElementById("mpTitlePreview").value = this.vehicleData.title || "";
      document.getElementById("mpDescPreview").value = this.vehicleData.description || "";
      const mpSourceEl = document.getElementById("mpCaptionSourceDebug");
      if (mpSourceEl) {
        mpSourceEl.textContent = `Marketplace source: ${String(merged?.caption_source || this.getMarketplaceSource(this.vehicleData))}`;
      }
      document.getElementById("mpLocation").value = this.vehicleData.location;
      document.getElementById("mpMake").value = this.vehicleData.make || "";
      document.getElementById("mpModel").value = this.vehicleData.model || "";
      document.getElementById("mpPrice").value = this.vehicleData.price || "";
      document.getElementById("mpVehicleType").value = this.vehicleData.vehicle_type;
      document.getElementById("mpYear").value = this.vehicleData.year || "";
      document.getElementById("mpMileage").value = this.vehicleData.mileage || "0";
      document.getElementById("mpBodyStyle").value = this.vehicleData.body_style;
      document.getElementById("mpCondition").value = this.vehicleData.condition;
      document.getElementById("mpFuelType").value = this.vehicleData.fuel_type || "";
      document.getElementById("mpTransmission").value = this.vehicleData.transmission;
      const imageUrlsField = document.getElementById("mpImageUrls");
      if (imageUrlsField) imageUrlsField.value = this.vehicleData.image_urls.join("\n");
      this.renderMarketplaceImagePreview(this.vehicleData.image_urls);

      const missing = [];
      if (!this.vehicleData.make) missing.push("make");
      if (!this.vehicleData.model) missing.push("model");
      if (!this.vehicleData.price) missing.push("price");
      if (!this.vehicleData.year) missing.push("year");

      this.setMpStatus(
        missing.length
          ? "error"
          : "success",
        missing.length
          ? `Vehicle loaded, but missing: ${missing.join(", ")}`
          : `Vehicle loaded: ${this.vehicleData.title}. Photos: ${this.vehicleData.image_urls.length}`
      );
    } catch (error) {
      const bodyHint = error?.message && error.message !== "Fetch failed"
        ? ` | ${error.message}`
        : "";
      this.setMpStatus("error", `Fetch failed:${bodyHint}`);
    }
  }

  async openMarketplaceCreate() {
    if (!this.vehicleData) {
      this.setMpStatus("error", "Fetch vehicle data first.");
      return;
    }

    await this.startAutoFill(true);
  }

  armMarketplaceTab(tabId) {
    if (!tabId) return;
    const startAutomation = async () => {
      try {
        await chrome.tabs.sendMessage(tabId, { type: "START_MARKETPLACE_AUTOFILL" });
      } catch (_) {
        try {
          await chrome.scripting.executeScript({
            target: { tabId },
            files: ["content_marketplace.js"],
          });
        } catch (error) {
          this.setMpStatus("error", `Could not inject Marketplace automation: ${error.message}`);
        }
      }
    };

    const listener = (updatedTabId, changeInfo) => {
      if (updatedTabId !== tabId || changeInfo.status !== "complete") return;
      chrome.tabs.onUpdated.removeListener(listener);
      startAutomation();
    };

    chrome.tabs.onUpdated.addListener(listener);
    setTimeout(startAutomation, 7000);
  }

  async startAutoFill(autoPublish = true) {
    if (!this.vehicleData) {
      this.setMpStatus("error", "Fetch vehicle data first.");
      return;
    }

    const sessionId = `mp-${this.vehicleData.automobile_id}-${Date.now()}`;
    const expiresAt = Date.now() + 15 * 60 * 1000;

    const payload = this.normalizeVehicleData({
      ...this.vehicleData,
      marketplace_title: document.getElementById("mpTitlePreview")?.value || this.vehicleData.title,
      marketplace_copy: document.getElementById("mpDescPreview")?.value || this.vehicleData.description,
      location: document.getElementById("mpLocation")?.value || this.vehicleData.location,
      make: document.getElementById("mpMake")?.value || this.vehicleData.make,
      model: document.getElementById("mpModel")?.value || this.vehicleData.model,
      price: document.getElementById("mpPrice")?.value || this.vehicleData.price,
      vehicle_type: document.getElementById("mpVehicleType")?.value || this.vehicleData.vehicle_type,
      year: document.getElementById("mpYear")?.value || this.vehicleData.year,
      mileage: document.getElementById("mpMileage")?.value || this.vehicleData.mileage,
      body_style: document.getElementById("mpBodyStyle")?.value || this.vehicleData.body_style,
      condition: document.getElementById("mpCondition")?.value || this.vehicleData.condition,
      fuel_type: document.getElementById("mpFuelType")?.value || this.vehicleData.fuel_type,
      transmission: document.getElementById("mpTransmission")?.value || this.vehicleData.transmission,
      image_urls: document.getElementById("mpImageUrls")?.value.split(/[\n,]+/).map((u) => u.trim()).filter(Boolean) || this.vehicleData.image_urls,
    });
    payload.vehicle_type = "Car/Van";
    payload.location = "Dhaka, Bangladesh";
    payload.mileage = payload.mileage || "0";
    payload.body_style = "Small car";
    payload.condition = "Excellent";
    payload.transmission = "Automatic transmission";

    await chrome.storage.local.set({
      mpAutoActive: true,
      mpVehicleData: payload,
      mpSessionId: sessionId,
      mpSessionExpiresAt: expiresAt,
      mpAutoPublish: Boolean(autoPublish),
      pageLoadDelayMs: 5000,
    });

    const url = "https://www.facebook.com/marketplace/create/vehicle/";
    const tab = await chrome.tabs.create({ url, active: true });
    this.armMarketplaceTab(tab?.id);

    this.setMpStatus("success", "Marketplace vehicle form autofill started. Review before publishing.");
  }

  async testConnection() {
    const baseUrl = this.getApiBase();
    try {
      const res = await fetch(`${baseUrl}/api/automobile/`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      this.setMpStatus("success", "Backend connection OK.");
    } catch (error) {
      this.setMpStatus("error", `Connection failed: ${error.message}`);
    }
  }

  setupUI() {
    const mpFetchBtn = document.getElementById("mpFetchData");
    const mpOpenBtn = document.getElementById("mpOpenCreate");
    const mpAutoFillBtn = document.getElementById("mpAutoFill");
    const mpHumanBtn = document.getElementById("mpHumanMode");
    const mpTestBtn = document.getElementById("mpTestConnection");

    if (mpFetchBtn) mpFetchBtn.onclick = () => this.fetchVehicleData();
    if (mpOpenBtn) mpOpenBtn.onclick = () => this.openMarketplaceCreate();
    if (mpAutoFillBtn) mpAutoFillBtn.onclick = () => this.startAutoFill(true);
    if (mpHumanBtn) mpHumanBtn.onclick = () => this.startAutoFill(false);
    if (mpTestBtn) mpTestBtn.onclick = () => this.testConnection();
    const mpImageUrls = document.getElementById("mpImageUrls");
    if (mpImageUrls) {
      mpImageUrls.oninput = () => {
        this.renderMarketplaceImagePreview(mpImageUrls.value.split(/[\n,]+/).map((u) => u.trim()).filter(Boolean));
      };
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  try {
    new GroupBlastManager();
    new MarketplaceBlastManager();
  } catch (error) {
    console.error("[Popup] Bootstrap failed:", error);
    writePopupBootstrapError(error?.message || String(error));
  }
});

