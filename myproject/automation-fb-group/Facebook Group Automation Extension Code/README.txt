INSTALLATION:
1. Open Chrome and navigate to chrome://extensions/
2. Enable "Developer mode" (top right toggle).
3. Click "Load unpacked" and select the extension folder.

DJANGO INTEGRATION:
The extension expects your Django server to be running at http://localhost:8000.
Ensure CORS headers are enabled in Django to allow requests from the extension:
- Install 'django-cors-headers'
- Add it to INSTALLED_APPS and MIDDLEWARE.
- Set CORS_ALLOW_ALL_ORIGINS = True (for development).

USAGE:
1. Open the extension popup.
2. Enter the Automobile ID from your database.
3. Add the URLs of the Facebook Groups you are a member of.
4. Click 'Fetch Data' then 'Post to Groups'.
5. The extension will open tabs and fill the details.

SAFETY LIMITS:
- The background script includes a 10-second delay between tabs.
- Do not post to more than 5 groups in a single session to prevent account flags.