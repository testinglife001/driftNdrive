# Backend Setup Checklist

## 1) Create the env file

- For local development:
  - copy `.env.local.example` to `.env`
- For production:
  - copy `.env.production.example` to `.env`

## 2) Fill required keys

### Text AI
- `OPENROUTER_API_KEY` or `GROQ_API_KEY` or `GEMINI_API_KEY`
- Recommended:
  - `AI_PROVIDER=openrouter`
  - `AI_FALLBACK_PROVIDERS=openrouter,groq,gemini,local`

### Media AI
- `GEMINI_API_KEY`
- `FAL_KEY`
- `REPLICATE_API_TOKEN`
- `HUGGINGFACE_API_TOKEN`

### Meta publish
- `FACEBOOK_APP_ID`
- `FACEBOOK_APP_SECRET`
- `FACEBOOK_ACCESS_TOKEN`
- `FACEBOOK_PAGE_ID`
- `INSTAGRAM_BUSINESS_ID`

### YouTube publish
- `YOUTUBE_CREDENTIALS` or `YOUTUBE_TOKEN_FILE`
- `YOUTUBE_CLIENT_SECRET_FILE`
- `YOUTUBE_CHANNEL_ID`

## 3) Install dependencies

```powershell
cd backend
python -m venv venv
.\venv\Scripts\pip install -r requirements.txt
```

## 4) Run checks and migrations

```powershell
.\venv\Scripts\python.exe manage.py check
.\venv\Scripts\python.exe manage.py makemigrations
.\venv\Scripts\python.exe manage.py migrate
```

## 5) Run smoke tests

```powershell
.\venv\Scripts\python.exe manage.py check_publish_readiness
.\venv\Scripts\python.exe manage.py ai_smoke
```

## 6) Start services

- Django:
  - `.\venv\Scripts\python.exe manage.py runserver`
- Celery worker:
  - `celery -A config worker -l info`
- Celery beat:
  - `celery -A config beat -l info`

## 6.1) Load the browser extension correctly

- Use either Chrome-loadable extension folder:
  - repo-root: `E:\audwit\coding dj-react\djreact-driftNdrive\myproject\extension`
  - backend-local copy: `E:\audwit\coding dj-react\djreact-driftNdrive\myproject\backend\browser_extension`
- Do **not** load these backend Python package folders in Chrome:
  - `backend\automobile\extension`
  - `backend\autovehicle\extension`
- Reason:
  - those backend folders contain Python package files such as `__init__.py` and generated `__pycache__`
  - Chrome unpacked extensions reject folders with underscore-prefixed names

Load it in Chrome:
1. Open `chrome://extensions`
2. Enable `Developer mode`
3. Click `Load unpacked`
4. Select the repo-root `extension/` folder or the backend-local `browser_extension/` folder
5. Keep the Django backend running at `http://127.0.0.1:8000`
6. Open the extension popup and connect it to the backend data source

## 7) Verify outputs

- `ai_content_json` is saved on generated content rows
- `ai_media_json` is saved on generated media rows
- Publish jobs reuse the same normalized schema

## 8) Troubleshooting

- If media generation fails, check provider keys and fallback order.
- If Meta publish fails, re-run `check_publish_readiness`.
- If YouTube fails, confirm `token.js` or `token.json` and `client_secret.json` are present under `backend/`.
- If Chrome says `Cannot load extension with file or directory name __init__.py` or `__pycache__`, you selected a backend Python package folder instead of the browser extension folder.
