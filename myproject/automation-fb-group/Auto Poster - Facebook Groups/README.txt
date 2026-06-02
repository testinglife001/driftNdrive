===============================================================================
 AUTO POSTER - FACEBOOK GROUPS EXTENSION
===============================================================================

PURPOSE:
This Chrome extension automates the process of posting automobile listings 
to multiple Facebook groups. It interfaces with a Django REST Backend to 
fetch listing details and simulates human user actions (typing, clicking) 
in the browser to comply with Facebook's Terms of Service regarding 
unauthorized API usage.

ARCHITECTURE:
- Django Backend: Serves automobile data via `/automobile/<id>/automation-data/`
- Popup (UI): User inputs group URLs and Automobile ID.
- Background Script: Orchestrates the tabs and enforces 60-second delays 
  between group posts to prevent spam flags.
- Content Script: Interacts directly with the Facebook DOM.

SETUP INSTRUCTIONS:

1. Django Backend Preparation:
   - Ensure your Django server is running and accessible.
   - Enable CORS on the Django side (django-cors-headers) to allow the 
     chrome-extension:// origin to fetch data.
   - Verify that `GET /automobile/<id>/automation-data/?mode=group_post` 
     returns the expected JSON payload.

2. Extension Installation:
   - Open Google Chrome and navigate to `chrome://extensions/`.
   - Enable "Developer mode" (top right toggle).
   - Click "Load unpacked" and select the directory containing these files.
   - The extension icon should appear in your toolbar.

3. Usage:
   - Click the extension icon.
   - Enter your Django API Base URL (e.g., http://localhost:8000).
   - Enter the Automobile ID and click "Fetch Automobile Data".
   - Click "+ Add Another Group URL" to input multiple target groups.
   - Click "Post to Groups". 
   - The extension will open tabs sequentially and post the content. 
   - DO NOT interact with the opened tabs while automation is in progress.

COMPLIANCE & FEATURES:
- Rate Limiting: A mandatory 60-second delay exists between posting to 
  different groups to avoid Facebook's anti-spam algorithms.
- Human Simulation: Uses `insertText` and random delays to simulate 
  organic typing speed.
- Clipboard Fallback: If the DOM structure changes and automation fails, 
  the extension automatically copies the post text to your clipboard so 
  you can paste it manually.
- Image URLs: Due to the complexity and security restrictions of 
  programmatically uploading files via DOM, image URLs are appended as 
  text links at the bottom of the post.

LIMITATIONS & FACEBOOK DOM:
Facebook updates its DOM frequently. The selectors in `content.js` 
(aria-labels, roles) are the most stable targets, but may require updates 
if Facebook changes its UI structure.