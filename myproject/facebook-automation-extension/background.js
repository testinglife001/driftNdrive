const DEFAULT_API_BASE = "http://127.0.0.1:8000/api/automobile";

async function getSettings() {
  const data = await chrome.storage.sync.get(["apiBaseUrl"]);
  return {
    apiBaseUrl: data.apiBaseUrl || DEFAULT_API_BASE,
  };
}

async function fetchAutomationData({ automobileId, mode }) {
  const { apiBaseUrl } = await getSettings();
  const url = `${apiBaseUrl}/${automobileId}/automation-data/?mode=${encodeURIComponent(mode)}`;
  const res = await fetch(url, { method: "GET" });
  if (!res.ok) throw new Error(`Failed to fetch automation data: ${res.status}`);
  return { data: await res.json(), apiBaseUrl };
}

async function postCallback(apiBaseUrl, payload) {
  await fetch(`${apiBaseUrl}/automation/callback/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

async function openTab(url) {
  return chrome.tabs.create({ url, active: true });
}

async function sendToTab(tabId, message) {
  return chrome.tabs.sendMessage(tabId, message);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "START_AUTOMATION") return;

  (async () => {
    const { automobileId, mode, groupUrls = [] } = message.payload;
    const { data, apiBaseUrl } = await fetchAutomationData({ automobileId, mode });

    if (mode === "group_post") {
      const targets = groupUrls.length ? groupUrls : ["https://www.facebook.com/groups/"];
      const results = [];

      for (const groupUrl of targets) {
        try {
          const tab = await openTab(groupUrl);
          await new Promise((r) => setTimeout(r, 3500));

          const runResult = await sendToTab(tab.id, {
            type: "RUN_GROUP_POST_AUTOMATION",
            payload: {
              automobileId,
              groupUrl,
              message: data.payload.message,
              photos: data.payload.photos,
              maxRetries: 3,
            },
          });

          results.push(runResult || { ok: false, error: "No response from content script", groupUrl });

          await postCallback(apiBaseUrl, {
            automobile_id: automobileId,
            mode: "group_post",
            status: runResult?.ok ? "success" : "failed",
            group_url: groupUrl,
            target: "facebook_group",
            message: runResult?.message || "",
            error: runResult?.error || "",
            result: runResult || {},
            metadata: { at: new Date().toISOString() },
          });
        } catch (err) {
          const errorMessage = String(err?.message || err);
          results.push({ ok: false, error: errorMessage, groupUrl });

          await postCallback(apiBaseUrl, {
            automobile_id: automobileId,
            mode: "group_post",
            status: "failed",
            group_url: groupUrl,
            target: "facebook_group",
            error: errorMessage,
            metadata: { at: new Date().toISOString() },
          });
        }
      }

      sendResponse({ ok: true, mode, results });
      return;
    }

    if (mode === "marketplace_listing") {
      const createUrl = "https://www.facebook.com/marketplace/create/vehicle";
      const tab = await openTab(createUrl);
      await new Promise((r) => setTimeout(r, 3500));

      try {
        const runResult = await sendToTab(tab.id, {
          type: "RUN_MARKETPLACE_AUTOMATION",
          payload: {
            automobileId,
            vehicleData: data.payload,
            maxRetries: 4,
          },
        });

        await postCallback(apiBaseUrl, {
          automobile_id: automobileId,
          mode: "marketplace_listing",
          status: runResult?.ok ? "success" : "failed",
          target: "facebook_marketplace_vehicle",
          message: runResult?.message || "",
          error: runResult?.error || "",
          result: runResult || {},
          metadata: { at: new Date().toISOString() },
        });

        sendResponse({ ok: !!runResult?.ok, mode, result: runResult });
      } catch (err) {
        const errorMessage = String(err?.message || err);
        await postCallback(apiBaseUrl, {
          automobile_id: automobileId,
          mode: "marketplace_listing",
          status: "failed",
          target: "facebook_marketplace_vehicle",
          error: errorMessage,
          metadata: { at: new Date().toISOString() },
        });
        sendResponse({ ok: false, mode, error: errorMessage });
      }
    }
  })().catch((err) => {
    sendResponse({ ok: false, error: String(err?.message || err) });
  });

  return true;
});
