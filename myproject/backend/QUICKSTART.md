# Quickstart

## Local setup

1. Copy `backend/.env.local.example` to `backend/.env`
2. From `backend/`, run:

```powershell
.\bootstrap.ps1 -EnvProfile local -StartRedisDocker
```

3. Start the stack:

```powershell
.\run-all.ps1 -StartRedisDocker
```

## Check it

```powershell
.\venv\Scripts\python.exe manage.py check
.\venv\Scripts\python.exe manage.py check_publish_readiness
.\venv\Scripts\python.exe manage.py ai_smoke
```

## What is stored

- AI text payloads: `ai_content_json`
- AI media payloads: `ai_media_json`

## If you deploy

- Copy `backend/.env.production.example` to `backend/.env`
- Set real provider keys and credentials
- Run `.\bootstrap.ps1 -EnvProfile production`
