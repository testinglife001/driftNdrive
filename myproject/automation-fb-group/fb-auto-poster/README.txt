╔══════════════════════════════════════════════════════════════════════╗
║                AUTO POSTER — FACEBOOK GROUPS EXTENSION              ║
║                   Setup & Configuration Guide                       ║
╚══════════════════════════════════════════════════════════════════════╝

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 1. EXTENSION SETUP
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  a) Replace all placeholder values before installing:
     - manifest.json → host_permissions
       Replace "YOUR_WEBSITE_DOMAIN/*" with your Django app's domain
       e.g. "https://myautoapp.example.com/*"

  b) Create icon files (16×16, 48×48, 128×128 PNG) in the icons/ folder.
     You can generate simple icons at https://favicon.io or similar.

  c) Load the extension in Chrome:
     1. Open chrome://extensions/
     2. Enable "Developer mode" (top-right toggle)
     3. Click "Load unpacked"
     4. Select the fb-auto-poster/ root directory

  d) Pin the extension to your toolbar for easy access.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 2. CONFIGURATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  Open the extension popup and:

  a) Expand "⚙️ API Configuration"
  b) Enter your Django API Base URL (e.g. https://myautoapp.example.com)
  c) If your API requires authentication, enter your API token/key
  d) Click "Save Settings"

  The settings persist across browser sessions via chrome.storage.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 3. USAGE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  a) Enter an Automobile ID and click "Fetch" to pull data from your
     Django API. A preview of the formatted post will appear.

  b) Add one or more Facebook group URLs using the dynamic input fields.
     Click "+ Add Group" to add more. Each URL must match:
       https://www.facebook.com/groups/<id-or-name>/

  c) Ensure you are logged into Facebook in this browser.

  d) Click "🚀 Post to Groups". The extension will:
     - Pre-fetch all images from Cloudinary via the background script
     - Open each group in a background tab
     - Wait for the page to load
     - Open the "Create post" composer
     - Type the formatted automobile text
     - Upload images via the file input mechanism
     - Click the "Post" button
     - Handle approval / disabled states
     - Copy to clipboard as fallback if automation fails
     - Close the tab and move to the next group (with a delay)

  e) Watch the "📋 Status" log area for real-time progress.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 4. FACEBOOK COMPLIANCE NOTES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  This extension is designed to comply with Facebook's Terms of Service:

  • No unauthorized API calls — all actions simulate real user behaviour
    through DOM manipulation only.

  • Rate limiting — a 12-second delay is enforced between group tabs,
    and randomised delays (2–5 s) are used between in-page actions.

  • Batch limits — maximum 10 groups per posting batch.

  • No scraping — the extension only reads/writes to the page the user
    has explicitly navigated to.

  ⚠️  WARNING: Excessive automated posting, even via DOM simulation,
  may trigger Facebook's anti-spam systems. Use responsibly:
    - Do not post to more than 5–10 groups per day per account.
    - Vary your post content between groups.
    - Avoid posting the same content to dozens of groups rapidly.
    - The extension is a tool for efficiency, NOT for mass spam.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 5. TROUBLESHOOTING
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  Problem                          Solution
  ──────────────────────────────────────────────────────────────────
  "API returned 401/403"           Check your API key in settings.
  "Could not find Create post"     Facebook may have changed their
                                   DOM. Update SELECTORS in content.js.
  "Not logged into Facebook"       Log into FB in your browser first.
  "Post button is disabled"        The group may require admin
                                   approval or restrict posting.
  "Image upload failed"            Check Cloudinary URLs are publicly
                                   accessible. Images may be too large.
  Content script not responding    Reload the FB page. Check that the
                                   extension has host permissions.
  Clipboard fallback triggered     Paste manually using Ctrl+V in the
                                   Facebook composer.

  Facebook regularly updates their DOM structure. If the extension
  stops working, the selector arrays in content/content.js (the
  SELECTORS object) will need to be updated to match the new elements.
  Use Chrome DevTools to inspect the current DOM.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 6. FILE OVERVIEW
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  manifest.json     — Extension manifest (Manifest V3)
  background.js     — Service worker: API calls, image fetching,
                      tab orchestration, rate limiting
  popup/popup.html  — Popup UI markup
  popup/popup.css   — Popup styling
  popup/popup.js    — Popup logic: group URLs, fetching, triggers
  content/content.js— Facebook DOM automation: composer, typing,
                      image upload, post submission
  content/utils.js  — Shared utilities: delays, element detection,
                      logging, text helpers
  icons/            — Extension icons (16, 48, 128 px PNG)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 7. DJANGO APP CHANGES REQUIRED
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  See the "DJANGO APP CHANGES" section below this README in the
  original response for complete code and instructions.