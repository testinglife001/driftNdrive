================================================================================
  AutoPoster — Facebook Group Automobile Listing Automation Extension
================================================================================

1. OVERVIEW
-----------
AutoPoster is a Chrome/Chromium browser extension (Manifest V3) that automates
posting automobile listings to multiple Facebook groups.  It fetches vehicle
data from a Django REST API, opens each target group in a new tab, and
simulates user interactions (clicks, text input, image upload) to create
posts.  Inter-post delays are enforced to comply with Facebook's anti-spam
and rate-limit policies.

2. FILES
--------
  manifest.json   — Extension manifest (MV3). Declares permissions,
                    content scripts, and service worker.
  background.js   — Service worker that orchestrates sequential posting,
                    fetches images as Base64, and reports progress.
  popup.html      — Popup UI for entering group URLs, fetching automobile
                    data, and monitoring posting progress.
  popup.js        — Logic for the popup UI: dynamic URL list, API fetch,
                    and communication with the background script.
  content.js      — Injected into Facebook group pages.  Performs DOM
                    automation: open composer, fill text, upload images,
                    submit post.
  utils.js        — Shared helpers: sleep, randomDelay, waitForElement,
                    logging, safeExecute.
  README.txt      — This file.

3. SETUP
--------
  a) Clone or download this repository into a local directory.

  b) (Optional) Create icon images and place them in an icons/ subdirectory:
       icons/icon16.png
       icons/icon48.png
       icons/icon128.png
     If you skip this step, Chrome will use a default icon.

  c) Open Chrome and navigate to: chrome://extensions/

  d) Enable "Developer mode" (toggle in the top-right corner).

  e) Click "Load unpacked" and select the extension directory.

  f) The AutoPoster icon should appear in the browser toolbar.

4. DJANGO API REQUIREMENTS
---------------------------
The extension expects a Django REST API endpoint that returns automobile data
in the following JSON format:

  GET /api/automobiles/<id>/

  Response (200 OK):
  {
    "id": 1,
    "title": "2023 Toyota Camry SE",
    "make": "Toyota",
    "brand": "Camry",
    "model": "SE",
    "year": 2023,
    "features": "Leather seats, Sunroof, Navigation, Backup camera",
    "description": "Excellent condition, low mileage, one owner.",
    "price": "25000",
    "currency": "USD",
    "images": [
      "http://localhost:8000/media/autos/img1.jpg",
      "http://localhost:8000/media/autos/img2.jpg"
    ]
  }

Required Django-side changes:
  - Add a DRF view/serializer for the /api/automobiles/<id>/ endpoint.
  - Configure CORS headers (django-cors-headers) to allow requests from
    chrome-extension:// origins, or serve the API with appropriate
    Access-Control-Allow-Origin headers.
  - Ensure image URLs in the "images" array are publicly accessible or
    proxied through the Django media URL so the background script can
    fetch them.
  - If images are served from a separate CDN, add its domain to the
    extension's host_permissions in manifest.json.

5. USAGE
--------
  a) Click the AutoPoster icon in the browser toolbar.

  b) Enter your Django API base URL (default: http://localhost:8000).

  c) Add one or more Facebook group URLs using the "+ Add Group URL"
     button.  Each URL should point to a group where you are a member
     with posting privileges, e.g.:
       https://www.facebook.com/groups/1234567890

  d) Enter an Automobile ID and click "Fetch".  The listing preview
     should appear below.

  e) Click "🚀 Post to Groups".  The extension will:
       - Open each group URL in a new background tab.
       - Click "Create post", fill the composer with the listing text,
         upload images, and click "Post".
       - Enforce a 30–60 second randomised delay between groups.
       - Close each tab after processing.
       - Display progress and results in the status area.

  f) If automation fails for a group, the formatted post content is
     copied to your clipboard for manual pasting.

  g) IMPORTANT: Keep the popup open while posting is in progress.
     Closing the popup may interrupt the posting process.

6. FACEBOOK COMPLIANCE NOTES
------------------------------
  - This extension simulates genuine user interactions (clicks, keyboard
    input) rather than using Facebook's internal APIs.  This is consistent
    with Facebook's Terms of Service for user-initiated actions.

  - A randomised delay of 30–60 seconds is enforced between posts to
    avoid triggering Facebook's anti-spam mechanisms.  Do NOT reduce
    these delays below 30 seconds.

  - Facebook may still flag automated behaviour if posts are made to
    too many groups in a short period.  Recommended maximum: 5–10
    groups per session, with breaks between sessions.

  - Some groups require admin approval for posts.  The extension
    detects this scenario and reports it.

  - Facebook's DOM structure changes frequently.  If the extension
    stops working, update the selectors in content.js (SELECTORS
    object) to match the current Facebook markup.  Use browser
    DevTools to inspect elements and find updated aria-label or
    role attributes.

7. LIMITATIONS & KNOWN ISSUES
-------------------------------
  - Image upload relies on finding a hidden <input type="file"> element.
    If Facebook removes or obfuscates this input, image uploads will
    fail and the extension will fall back to including image URLs as
    text links.

  - The MV3 service worker may be terminated by Chrome after ~5 minutes
    of inactivity.  The popup sends keep-alive pings every 20 seconds,
    but if the popup is closed, long posting runs may be interrupted.

  - Facebook may present CAPTCHAs or temporary blocks if suspicious
    activity is detected.  The extension cannot solve CAPTCHAs
    automatically.

  - The extension does not support Facebook's Marketplace posting
    flow — it is designed for group feed posts only.

8. TROUBLESHOOTING
--------------------
  - "Could not find Create post button": You may not have permission
    to post in the group, or Facebook's DOM has changed.  Verify
    permissions and update selectors.

  - "Composer text area did not appear": Facebook may be loading
    slowly.  Increase TIMEOUTS.composerAppear in content.js.

  - "Post button not found": The post button may be disabled because
    the composer is not fully loaded or content is missing.  Wait
    longer after filling text or uploading images.

  - Images not uploaded: The file input selector may be outdated.
    Inspect the Facebook page in DevTools and update the
    SELECTORS.fileInput value.

  - Fetch fails: Ensure the Django API is running and accessible,
    and CORS is configured correctly.

9. LICENSE
----------
This project is provided as-is for development and testing purposes.
Use responsibly and in compliance with Facebook's Terms of Service.

================================================================================