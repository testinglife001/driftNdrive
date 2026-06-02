================================================================================
  AutoPost — Facebook Group Automobile Listing Automation Extension
================================================================================


1. OVERVIEW
-----------

AutoPost is a Chrome/Chromium browser extension (Manifest V3) that automates
posting automobile listings to multiple Facebook groups.  It fetches vehicle
data from a Django REST API, opens each target group in a new tab, and
simulates user interactions (clicks, text input, image upload) to create
posts.  Inter-post delays are enforced to comply with Facebook's anti-spam
and rate-limit policies.

Key design principles:
  - Simulates genuine user interactions — no unauthorized API calls.
  - Sequential processing with randomised 30–60 second inter-post delays.
  - Graceful failure handling with clipboard fallback for manual posting.
  - Real-time progress monitoring in the popup UI.


2. FILE STRUCTURE
-----------------

  manifest.json    — Extension manifest (MV3). Declares permissions,
                     content scripts, and service worker.
  background.js    — Service worker that orchestrates sequential posting,
                     fetches images as Base64, and reports progress.
  popup.html       — Popup UI for entering group URLs, fetching automobile
                     data, and monitoring posting progress.
  popup.js         — Logic for the popup UI: dynamic URL list, API fetch,
                     and communication with the background script.
  content.js       — Injected into Facebook group pages.  Performs DOM
                     automation: open composer, fill text, upload images,
                     submit post.
  utils.js         — Shared helpers: sleep, randomDelay, waitForElement,
                     logging, safeExecute.
  README.txt       — This file.

  (Optional)
  icons/
    icon16.png     — 16×16 extension icon
    icon48.png     — 48×48 extension icon
    icon128.png    — 128×128 extension icon


3. INSTALLATION
----------------

  a) Clone or download this repository into a local directory.

  b) (Optional) Create icon images and place them in the icons/ subdirectory.
     If you skip this step, Chrome will use default icons.

  c) Open Chrome and navigate to: chrome://extensions/

  d) Enable "Developer mode" (toggle in the top-right corner).

  e) Click "Load unpacked" and select the extension directory.

  f) The AutoPost icon should appear in the browser toolbar.


4. DJANGO API REQUIREMENTS
---------------------------

The extension expects a Django REST API endpoint that returns automobile
data in the following JSON format:

  GET /api/automobiles/<id>/

  Response (200 OK):
  {
    "id": 1,
    "title": "2023 Toyota Camry SE",
    "make": "Toyota",
    "brand": "Camry",
    "model": "SE",
    "year": 2023,
    "color": "Silver",
    "mileage": "15,000 mi",
    "features": "Leather seats, Sunroof, Navigation, Backup camera",
    "description": "Excellent condition, low mileage, one owner. "
                   "Garage kept, no accidents.",
    "price": "25000",
    "currency": "USD",
    "contact_info": "555-123-4567",
    "listing_url": "https://example.com/listing/1",
    "images": [
      "http://localhost:8000/media/autos/img1.jpg",
      "http://localhost:8000/media/autos/img2.jpg"
    ]
  }

Required fields:
  - title (or make/brand/model/year to auto-generate one)
  - price
  - description

Optional fields:
  - brand, model, year, color, mileage, features, currency,
    contact_info, listing_url, images


5. DJANGO BACKEND CHANGES
---------------------------

To integrate with this extension, make the following changes to the
Django application:

  a) CREATE A DRF ENDPOINT
     Add a RetrieveAPIView at /api/automobiles/<id>/ with a
     ModelSerializer that serialises all fields listed above.
     The "images" field should return a list of absolute URLs.

  b) CONFIGURE CORS
     Install django-cors-headers and add its middleware.  During
     development, set CORS_ALLOW_ALL_ORIGINS = True.  In production,
     restrict to chrome-extension:// origins or use token-based
     authentication.

  c) SERVE MEDIA FILES
     Ensure MEDIA_URL and MEDIA_ROOT are configured so that image URLs
     in the API response are publicly resolvable.  In development, add
     the media URL pattern to urls.py:
       from django.conf import settings
       from django.conf.urls.static import static
       urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

  d) ABSOLUTE IMAGE URLs
     In the serializer, use request.build_absolute_uri(obj.image.url)
     for each ImageField so the background script can fetch images
     without path resolution issues.

  e) AUTHENTICATION (RECOMMENDED)
     For production, add token or session authentication.  Extend the
     popup UI to accept an API key and include it in fetch() headers:
       headers: { 'Authorization': 'Token <key>' }


6. USAGE
---------

  a) Click the AutoPost icon in the browser toolbar.

  b) Enter your Django API base URL (default: http://localhost:8000).

  c) Add Facebook group URLs:
       - The first input field is displayed automatically.
       - Click "+ Add Another Facebook Group URL" to add another
         input row below the previous one.
       - Each row animates in with a floating effect.
       - Remove a URL by clicking the red ✕ button on its row.
       - URLs must point to groups where you are a member with
         posting privileges, e.g.:
           https://www.facebook.com/groups/1234567890

  d) Fetch an automobile listing:
       - Enter the Automobile ID in the "Enter Automobile ID" field.
       - Click "Fetch".
       - A preview card will appear showing the listing details.

  e) Post to groups:
       - Click "🚀 Post to Groups".
       - The extension will process groups sequentially:
           * Open the group URL in a new background tab.
           * Click "Create post" to open the composer.
           * Fill the text area with formatted automobile content.
           * Upload images (if available).
           * Click the "Post" button.
           * Detect if admin approval is required.
           * Close the tab and wait 30–60 seconds before the next group.
       - Real-time progress is displayed in the status area.

  f) If automation fails for a group, the formatted post content is
     automatically copied to your clipboard for manual pasting.

  g) You can cancel a posting session at any time by clicking the
     "✕ Cancel Posting" button.

  h) IMPORTANT: Keep the popup open while posting is in progress.
     Closing it may interrupt the process.


7. FACEBOOK COMPLIANCE NOTES
------------------------------

  - This extension simulates genuine user interactions (clicks, keyboard
    input) rather than using Facebook's internal APIs.  This approach is
    consistent with Facebook's Terms of Service for user-initiated
    actions, provided the user has explicitly consented to each posting
    action.

  - A randomised delay of 30–60 seconds is enforced BETWEEN EACH POST
    to avoid triggering Facebook's anti-spam mechanisms.  Do NOT reduce
    these delays below 30 seconds under any circumstances.

  - Facebook may still flag automated behaviour if posts are made to
    too many groups in a short period.  Recommended maximum: 5–10
    groups per session, with extended breaks between sessions.

  - Some groups require admin approval for posts.  The extension
    detects this scenario and reports it in the status area.

  - Facebook's DOM structure changes frequently.  If the extension
    stops working, update the selectors in content.js (SELECTORS
    object) to match the current Facebook markup.  Use Chrome DevTools
    to inspect elements and find updated aria-label or role attributes.


8. LIMITATIONS & KNOWN ISSUES
-------------------------------

  - Image upload relies on finding a hidden <input type="file"> element.
    If Facebook removes or obfuscates this input, image uploads will
    fail and the extension will fall back to including image URLs as
    text links in the post body.

  - The MV3 service worker may be terminated by Chrome after ~5 minutes
    of inactivity.  The popup sends keep-alive pings every 20 seconds,
    but if the popup is closed, long posting runs may be interrupted.

  - Facebook may present CAPTCHAs or temporary blocks if suspicious
    activity is detected.  The extension cannot solve CAPTCHAs
    automatically.

  - The extension does not support Facebook Marketplace posting — it
    is designed for group feed posts only.

  - Facebook frequently changes its DOM structure and aria-label values.
    The SELECTORS object in content.js may need periodic updates.


9. TROUBLESHOOTING
--------------------

  SYMPTOM                                LIKELY CAUSE / FIX
  ──────────────────────────────────────────────────────────────
  "Could not find Create post button"    No posting permission, or
                                         Facebook DOM changed. Verify
                                         permissions and update selectors
                                         in content.js.

  "Composer text area did not appear"    Slow loading. Increase
                                         TIMEOUTS.composerAppear in
                                         content.js.

  "Post button not found"                Composer not ready. Increase
                                         the delay after filling text.

  "Post button is disabled"              Content still processing or
                                         images not yet uploaded. Wait
                                         longer after image upload.

  Images not uploaded                    File input selector outdated.
                                         Use DevTools to find the
                                         current <input type="file">
                                         selector and update
                                         SELECTORS.fileInput.

  Fetch fails                            Django API not running, CORS
                                         not configured, or ID invalid.
                                         Check the API URL and try
                                         accessing it directly.

  Service worker terminates              Keep-alive pings stopped
  during long run                        (popup was closed). Keep the
                                         popup open for the entire
                                         posting session.


10. LICENSE
------------

This project is provided as-is for development and testing purposes.
Use responsibly and in compliance with Facebook's Terms of Service.

================================================================================