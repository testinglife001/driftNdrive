# Start Here

Run these steps in order:

## 1) Choose your env template

- Local development:
  - copy `.env.local.example` to `.env`
- Production:
  - copy `.env.production.example` to `.env`

## 2) Bootstrap the backend

From the `backend/` folder:

```powershell
.\bootstrap.ps1 -EnvProfile local -StartRedisDocker
```

This will:
- create the virtualenv if needed
- install dependencies
- create or preserve `.env`
- run migrations
- run backend checks
- run publish readiness checks
- run the AI smoke test

## 3) Start the app stack

After bootstrap succeeds:

```powershell
.\run-all.ps1 -StartRedisDocker
```

This starts:
- Django
- Celery worker
- Celery beat

## 3.1) Load the browser extension

- Load one of the Chrome-loadable browser extension folders:
  - repo-root: `E:\audwit\coding dj-react\djreact-driftNdrive\myproject\extension`
  - backend-local copy: `E:\audwit\coding dj-react\djreact-driftNdrive\myproject\backend\browser_extension`
- Do not use:
  - `backend\automobile\extension`
  - `backend\autovehicle\extension`
- Those backend folders are Python packages for Playwright/Django automation, not Chrome unpacked extensions.

## 4) Common checks

```powershell
.\venv\Scripts\python.exe manage.py check
.\venv\Scripts\python.exe manage.py check_publish_readiness
.\venv\Scripts\python.exe manage.py ai_smoke
```

## 4.1) Automation commands

```powershell
# Browser-side Facebook group posting automation
.\venv\Scripts\python.exe manage.py run_automation facebook_post --id=1 --group=https://www.facebook.com/groups/your-group-id

# Browser-side dynamic form filling automation
.\venv\Scripts\python.exe manage.py run_automation fill_form --id=1 --url=https://target-form-url

# Backend-only Marketplace listing automation
.\venv\Scripts\python.exe manage.py run_marketplace_listing --id=1
```

## 5) What to expect

- Generated AI content is stored in `ai_content_json`
- Generated media artifacts are stored in `ai_media_json`
- Publish tasks reuse the same normalized schema

## 6) If something fails

- Missing text AI:
  - set `OPENROUTER_API_KEY`, `GROQ_API_KEY`, or `GEMINI_API_KEY`
- Missing media AI:
  - set `GEMINI_API_KEY`, `FAL_KEY`, `REPLICATE_API_TOKEN`, or `HUGGINGFACE_API_TOKEN`
- Meta publish failure:
  - re-run `check_publish_readiness`
- YouTube failure:
  - confirm `token.js` or `token.json` and `client_secret.json` exist in `backend/`
