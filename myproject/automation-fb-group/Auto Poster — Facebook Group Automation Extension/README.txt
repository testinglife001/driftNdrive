===============================================================================
  AUTO POSTER — Facebook Group Automation Browser Extension
  Version 1.0.0
===============================================================================

PURPOSE
-------
Automates the process of posting automobile listings to multiple Facebook
groups.  The extension fetches listing data from a Django API and simulates
user actions (clicking, typing, uploading) within Facebook's web interface.

COMPLIANCE
----------
This extension simulates genuine user interactions.  It does NOT call any
undocumented or private Facebook API.  All actions are performed through
the DOM, exactly as a human would.  Configurable delays between posts
(default 30 s, minimum 10 s) help avoid triggering Facebook's anti-spam
systems.

IMPORTANT:  Users are solely responsible for ensuring their use of this
tool complies with Facebook's Terms of Service and Community Standards.
Excessive posting to groups may result in account restrictions.  Use
responsibly.


===============================================================================
  INSTALLATION
===============================================================================

1. Open Chrome and navigate to  chrome://extensions/

2. Enable "Developer mode" (toggle in the top-right corner).

3. Click "Load unpacked" and select the directory containing these files:
       manifest.json
       background.js
       popup.html
       popup.js
       content.js
       utils.js

4. The extension icon should appear in the toolbar.  Pin it for easy access.


===============================================================================
  DJANGO BACKEND SETUP
===============================================================================

The extension expects the following Django API endpoints to be available
(see the provided Django views.py for implementation):

  GET  /automobile/<id>/automation-data/?mode=group_post
       Returns: { automobile: {...}, mode: "group_post", payload: {...} }

  POST /automobile/automation/callback/
       Accepts: { automobile_id, mode, status, group_url, post_url, error, ... }

Required Automobile fields (used by the extension):
  - id, title, description, vehicle_type, location
  - year, make, model, price
  - primary_image_url, image_urls, all_image_urls
  - group_post_text, status

DJANGO CHANGES NEEDED:
  1. Ensure CORS headers are configured if the extension runs on a
     different origin.  Install django-cors-headers and add:
       CORS_ALLOW_ALL_ORIGINS = True   # or restrict to extension://
  2. The /automobile/automation/callback/ endpoint currently uses
     @permission_classes([AllowAny]).  For production, secure it with
     TokenAuthentication and provide the token to the extension.
  3. Ensure image URLs (Cloudinary, etc.) have CORS headers that allow
     cross-origin fetch from the extension's service worker.
  4. Optionally add a dedicated endpoint for the extension to query
     FacebookGroup objects so users can select groups from the DB
     instead of entering URLs manually.


===============================================================================
  USAGE
===============================================================================

1. Click the Auto Poster icon in the Chrome toolbar.

2. Configure API Settings:
   - API Base URL:  Your Django server address (e.g. http://localhost:8000)
   - API Token:     DRF authentication token (if required by your server)

3. Fetch an Automobile:
   - Enter the Automobile ID (database primary key).
   - Click "Fetch".  The listing preview should appear.

4. Add Facebook Group URLs:
   - Enter a group URL in the first input field.
   - Click "＋ Add Group URL" to add another input.
   - Click the ✕ button to remove a group.
   - Settings are saved automatically between sessions.

5. Adjust the delay between posts (minimum 10 seconds).

6. Click "🚀 Post to Groups":
   - The extension will open each group in a new tab.
   - It automates clicking "Create Post", typing the listing text,
     uploading images, and clicking "Post".
   - Progress is shown in the status log.
   - If automation fails, the content is copied to your clipboard
     for manual pasting.

7. Review the status log for results.  Each group is reported as
   success or failure with a descriptive message.


===============================================================================
  FILE OVERVIEW
===============================================================================

manifest.json   — Extension configuration (MV3).  Declares permissions,
                  content scripts, and the service worker.

background.js   — Service worker.  Fetches data from the Django API,
                  pre-downloads images as base64, orchestrates sequential
                  group posting, and sends result callbacks to Django.

popup.html      — Popup UI markup.  Clean, modern interface for entering
                  group URLs, fetching automobiles, and triggering posts.

popup.js        — Popup logic.  Handles dynamic group URL inputs, API
                  interaction via background messages, and status display.

content.js      — Injected on Facebook group pages.  Automates DOM
                  interactions: opening the composer, typing text,
                  uploading images, clicking Post, and error detection.

utils.js        — Shared helpers: delays, element detection, logging,
                  clipboard fallback, base64/file conversion, and text
                  formatting.


===============================================================================
  TROUBLESHOOTING
===============================================================================

- "Content script not ready":  The Facebook page may have loaded slowly.
  The extension retries up to 10 times.  Refresh the group page manually
  if issues persist.

- Images not uploading:  Facebook's composer must support file uploads.
  Some groups may restrict image posts.  Check the status log — if
  upload fails, the text (with image URLs) is copied to the clipboard.

- "Post requires admin approval":  This is normal for groups with admin-
  only posting.  The extension reports this as a success with a note.

- CORS errors:  Ensure your Django server has django-cors-headers
  configured and that image hosting (Cloudinary, etc.) allows
  cross-origin requests.

- Extension not loading:  Check chrome://extensions/ for error messages.
  Ensure ALL files are in the same directory and manifest.json is valid.


===============================================================================
  ARCHITECTURE NOTES
===============================================================================

Data Flow:
  popup.js → chrome.runtime.sendMessage → background.js
  background.js → chrome.tabs.create → Facebook group tab
  background.js → chrome.tabs.sendMessage → content.js
  content.js → DOM interaction → result
  content.js → chrome.runtime.sendMessage(response) → background.js
  background.js → fetch(callback_url) → Django API

Image Handling:
  Images are fetched by the service worker (which has cross-origin
  permissions) and converted to base64.  They are sent to the content
  script, which converts them back to File objects and injects them
  into Facebook's <input type="file"> via the DataTransfer API.

Error Handling:
  - Each step has a timeout and fallback logic.
  - Errors are logged to chrome.storage.local for review.
  - If any step fails, the post text is copied to the clipboard so
    the user can paste manually.
  - Results are reported back to Django via the callback endpoint.

Rate Limiting:
  - A configurable delay (default 30 s) is enforced between posts
    to different groups.
  - Small random delays (200–1500 ms) are inserted between individual
    DOM actions to mimic human behavior.