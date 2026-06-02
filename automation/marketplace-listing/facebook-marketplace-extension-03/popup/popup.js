// popup/popup.js

let currentAutoData = null;

document.addEventListener("DOMContentLoaded", () => {
  // Element references
  const loginForm = document.getElementById("login-form");
  const loggedInSection = document.getElementById("logged-in");
  const autoSection = document.getElementById("auto-section");
  const rateLimitSection = document.getElementById("rate-limit-section");
  const statusSection = document.getElementById("status-section");
  const statusMessage = document.getElementById("status-message");

  const usernameInput = document.getElementById("username");
  const passwordInput = document.getElementById("password");
  const loginBtn = document.getElementById("login-btn");
  const loginError = document.getElementById("login-error");
  const logoutBtn = document.getElementById("logout-btn");

  const autoIdInput = document.getElementById("auto-id");
  const fetchBtn = document.getElementById("fetch-btn");
  const browseBtn = document.getElementById("browse-btn");

  const autoPreview = document.getElementById("auto-preview");
  const previewImage = document.getElementById("preview-image");
  const previewTitle = document.getElementById("preview-title");
  const previewPrice = document.getElementById("preview-price");
  const previewMeta = document.getElementById("preview-meta");
  const createListingBtn = document.getElementById("create-listing-btn");

  const autoList = document.getElementById("auto-list");
  const autoListItems = document.getElementById("auto-list-items");

  const dailyCountEl = document.getElementById("daily-count");
  const rateBarFill = document.getElementById("rate-bar-fill");

  // ─── Initialize ────────────────────────────────────────────────

  checkAuthStatus();

  // ─── Event Listeners ───────────────────────────────────────────

  loginBtn.addEventListener("click", handleLogin);
  logoutBtn.addEventListener("click", handleLogout);
  fetchBtn.addEventListener("click", handleFetchAuto);
  browseBtn.addEventListener("click", handleBrowse);
  createListingBtn.addEventListener("click", handleCreateListing);

  // Enter key on password
  passwordInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleLogin();
  });

  autoIdInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleFetchAuto();
  });

  // ─── Auth ──────────────────────────────────────────────────────

  async function checkAuthStatus() {
    const result = await chrome.storage.local.get("authToken");
    if (result.authToken) {
      showLoggedInState();
      updateRateLimit();
    } else {
      showLoggedOutState();
    }
  }

  async function handleLogin() {
    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();

    if (!username || !password) {
      showError("Please enter both username and password");
      return;
    }

    loginBtn.disabled = true;
    loginBtn.textContent = "Logging in...";
    loginError.classList.add("hidden");

    chrome.runtime.sendMessage(
      { type: "LOGIN", username, password },
      (response) => {
        loginBtn.disabled = false;
        loginBtn.textContent = "Log In";

        if (response?.error) {
          showError(response.error);
        } else if (response?.success) {
          showLoggedInState();
          updateRateLimit();
        }
      }
    );
  }

  function handleLogout() {
    chrome.runtime.sendMessage({ type: "LOGOUT" });
    showLoggedOutState();
    currentAutoData = null;
  }

  function showLoggedInState() {
    loginForm.classList.add("hidden");
    loggedInSection.classList.remove("hidden");
    autoSection.classList.remove("hidden");
    rateLimitSection.classList.remove("hidden");
  }

  function showLoggedOutState() {
    loginForm.classList.remove("hidden");
    loggedInSection.classList.add("hidden");
    autoSection.classList.add("hidden");
    rateLimitSection.classList.add("hidden");
  }

  // ─── Fetch Automobile ──────────────────────────────────────────

  async function handleFetchAuto() {
    const id = autoIdInput.value.trim();
    if (!id) {
      showStatus("Please enter an automobile ID", "error");
      return;
    }

    fetchBtn.disabled = true;
    fetchBtn.textContent = "...";

    chrome.runtime.sendMessage(
      { type: "FETCH_AUTOMOBILE", automobileId: id },
      (response) => {
        fetchBtn.disabled = false;
        fetchBtn.textContent = "Fetch";

        if (response?.error) {
          showStatus(response.error, "error");
        } else {
          currentAutoData = response;
          showAutoPreview(response);
        }
      }
    );
  }

  async function handleBrowse() {
    browseBtn.disabled = true;
    browseBtn.textContent = "Loading...";

    chrome.runtime.sendMessage(
      { type: "FETCH_AUTOMOBILE_LIST" },
      (response) => {
        browseBtn.disabled = false;
        browseBtn.textContent = "Browse My Automobiles";

        if (response?.error) {
          showStatus(response.error, "error");
        } else if (Array.isArray(response)) {
          showAutoList(response);
        }
      }
    );
  }

  function showAutoPreview(auto) {
    autoPreview.classList.remove("hidden");
    autoList.classList.add("hidden");

    previewTitle.textContent = auto.fb_title;
    previewPrice.textContent = `$${Number(auto.price).toLocaleString()}`;
    previewMeta.textContent =
      `${auto.year} · ${auto.mileage?.toLocaleString() || "?"} miles · ${auto.condition || ""}`;

    if (auto.image_urls?.length > 0) {
      previewImage.innerHTML = `<img src="${auto.image_urls[0]}" alt="auto" />`;
    } else {
      previewImage.textContent = "No Image";
    }
  }

  function showAutoList(autos) {
    autoList.classList.remove("hidden");
    autoPreview.classList.add("hidden");
    autoListItems.innerHTML = "";

    autos.forEach((auto) => {
      const item = document.createElement("div");
      item.className = "auto-list-item";
      item.innerHTML = `
        <div class="preview-image">
          ${
            auto.image_urls?.length
              ? `<img src="${auto.image_urls[0]}" alt="auto" />`
              : "No Img"
          }
        </div>
        <div class="auto-list-item-info">
          <div class="auto-list-item-title">${auto.fb_title}</div>
          <div class="auto-list-item-price">$${Number(auto.price).toLocaleString()}</div>
        </div>
      `;

      item.addEventListener("click", () => {
        autoIdInput.value = auto.id;
        currentAutoData = auto;
        showAutoPreview(auto);
      });

      autoListItems.appendChild(item);
    });
  }

  // ─── Create Listing ────────────────────────────────────────────

  async function handleCreateListing() {
    if (!currentAutoData) {
      showStatus("No automobile selected", "error");
      return;
    }

    // Check rate limit first
    const rateCheck = await new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: "CHECK_RATE_LIMIT" }, resolve);
    });

    if (!rateCheck.canProceed) {
      showStatus(
        rateCheck.reason === "daily_limit"
          ? "Daily listing limit reached. Try again tomorrow."
          : `Please wait before creating another listing.`,
        "warning"
      );
      return;
    }

    createListingBtn.disabled = true;
    createListingBtn.textContent = "Opening Facebook...";

    chrome.runtime.sendMessage(
      {
        type: "START_LISTING",
        automobileId: currentAutoData.id,
      },
      (response) => {
        createListingBtn.disabled = false;
        createListingBtn.textContent = "🚀 Create Facebook Listing";

        if (response?.error) {
          showStatus(response.error, "error");
        } else if (response?.success) {
          showStatus(
            "Facebook Marketplace opened! The form will be filled automatically.",
            "success"
          );
          updateRateLimit();
          // Close the popup
          setTimeout(() => window.close(), 2000);
        }
      }
    );
  }

  // ─── Rate Limit Display ────────────────────────────────────────

  async function updateRateLimit() {
    const result = await chrome.storage.local.get("rateLimiterState");
    const state = result.rateLimiterState || { dailyCount: 0, dailyLimit: 25 };

    dailyCountEl.textContent = state.dailyCount || 0;
    const pct = ((state.dailyCount || 0) / (state.dailyLimit || 25)) * 100;
    rateBarFill.style.width = `${Math.min(pct, 100)}%`;

    // Change color if approaching limit
    if (pct >= 80) {
      rateBarFill.style.background = "#e41e3f";
    } else if (pct >= 60) {
      rateBarFill.style.background = "#f7b928";
    }
  }

  // ─── Utility ───────────────────────────────────────────────────

  function showError(message) {
    loginError.textContent = message;
    loginError.classList.remove("hidden");
  }

  function showStatus(message, type = "success") {
    statusSection.classList.remove("hidden");
    statusMessage.textContent = message;
    statusMessage.className = `status-msg ${type}`;
  }
});