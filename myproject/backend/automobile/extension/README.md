# automobile/extension

This directory is a Django/Python automation package used by the `automobile` app.

It is **not** the Chrome unpacked extension folder.

Do not load this directory in `chrome://extensions`.

Use the repo-root browser extension instead:

```text
E:\audwit\coding dj-react\djreact-driftNdrive\myproject\extension
```

This backend package is imported by Django management commands and services such as:

- `manage.py run_automation`
- `automobile.services.*`
- `automobile.views.run_automation`

