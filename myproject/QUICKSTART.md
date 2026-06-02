# Quickstart

## 1) Backend first

Read the backend guide:

- [backend/QUICKSTART.md](backend/QUICKSTART.md)

Minimal backend flow:

```powershell
cd backend
Copy-Item .env.local.example .env
.\bootstrap.ps1 -EnvProfile local -StartRedisDocker
.\run-all.ps1 -StartRedisDocker
```

## 2) Frontend next

From the repo root:

```powershell
cd frontend
npm install
npm run dev
```

Frontend defaults:
- Vite dev server
- React + Fabric.js canvas editor
- Axios API layer

## 3) Verify

- Backend health:
  - `cd backend`
  - `.\venv\Scripts\python.exe manage.py check`
  - `.\venv\Scripts\python.exe manage.py check_publish_readiness`
  - `.\venv\Scripts\python.exe manage.py ai_smoke`
- Frontend:
  - open the Vite URL shown in the terminal

## 4) Production

For deploys, use:

```powershell
cd backend
Copy-Item .env.production.example .env
.\bootstrap.ps1 -EnvProfile production
```

Then start the stack with:

```powershell
.\run-all.ps1
```

## 5) Stored AI output

- Text payloads are stored in `ai_content_json`
- Media payloads are stored in `ai_media_json`
- Publish tasks reuse the same normalized schema
