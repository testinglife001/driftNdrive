# TODO

## Facebook group scraper fix (buyer-intent posts + WhatsApp reply)
- [ ] Inspect current scraper logic and identify failing selector(s).
- [ ] Update `scraper/scraper.js` to use robust multi-strategy post locators instead of only `div[data-testid="post_message"]`.
- [ ] Add diagnostics to log extracted text for candidate post containers and confirm buyer-intent keyword matching.
- [ ] Fix post URL extraction so we reliably send correct `post_url` to Django.
- [ ] Verify Django ingest endpoint receives leads; ensure reply queue can be triggered by `fb_reply_bot.js`.
- [ ] Run `node scraper/scraper.js` and confirm it detects buyer-intent posts in the target FB group.

