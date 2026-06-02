# YouTube and Meta Publishing Setup

## 1. Rename the two Google client secret files

Put both files in this `backend/` folder and give them unique names:

```powershell
Rename-Item .\client_secret.json client_secret_channel_1.json
Rename-Item .\client_secret_589557043932-3pgl0rqeaa5njamtmhislu97sen81qub.apps.googleusercontent.com.json client_secret_channel_2.json
```

If your second filename is different, replace it in the second command.

## 2. Generate two YouTube tokens

Run these commands from the project root:

```powershell
cd backend
.\venv\Scripts\python.exe generate_token.py --client-secret client_secret_channel_1.json --token token_channel_1.json
.\venv\Scripts\python.exe generate_token.py --client-secret client_secret_channel_2.json --token token_channel_2.json
```

Use the browser login for the correct YouTube account each time.

## 3. Get YouTube channel IDs

For each YouTube account:

1. Open https://www.youtube.com/account_advanced while logged into that account.
2. Copy `Channel ID`.
3. Add it to `.env`.

Example:

```env
YOUTUBE_CHANNEL_1_NAME=main
YOUTUBE_CHANNEL_1_ID=UCxxxxxxxxxxxxxxxxxxxxxx1
YOUTUBE_CREDENTIALS_1=token_channel_1.json

YOUTUBE_CHANNEL_2_NAME=second
YOUTUBE_CHANNEL_2_ID=UCxxxxxxxxxxxxxxxxxxxxxx2
YOUTUBE_CREDENTIALS_2=token_channel_2.json
```

`YOUTUBE_CREDENTIALS_1` and `YOUTUBE_CREDENTIALS_2` are token file paths, not Google Console IDs.

## 4. Publish to both YouTube channels

The backend now reads all configured `YOUTUBE_CREDENTIALS_N` entries and uploads the same video once per token.

Run Django:

```powershell
cd backend
.\venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

If Celery is enabled:

```powershell
cd backend
.\venv\Scripts\celery.exe -A config worker -l info
```

Publishing through the existing automobile pipeline or publish task will call `automobile.services.youtube.upload_youtube()` and upload to both channels.

## 5. Get META_CATALOG_ID

1. Open Meta Commerce Manager: https://business.facebook.com/commerce
2. Select your business.
3. Select the catalog you want to sync to.
4. Open catalog settings or overview.
5. Copy the catalog ID.
6. Add it to `.env`:

```env
META_CATALOG_ID=123456789012345
```

## 6. Get FB_AD_ACCOUNT_ID

1. Open Meta Ads Manager: https://adsmanager.facebook.com/
2. Use the account dropdown near the top-left.
3. Copy the ad account ID.
4. Add it without or with `act_`; the backend strips `act_` automatically.

```env
FB_AD_ACCOUNT_ID=123456789012345
```

## 7. Sync cars to Meta catalog

Make sure these are set in `.env`:

```env
FACEBOOK_APP_ID=
FACEBOOK_APP_SECRET=
FACEBOOK_PAGE_ID=
FACEBOOK_ACCESS_TOKEN=
FACEBOOK_API_VERSION=v25.0
META_CATALOG_ID=
FB_AD_ACCOUNT_ID=
```

Then run the existing catalog sync path from the app/admin, or call the Django task from a shell:

```powershell
cd backend
.\venv\Scripts\python.exe manage.py shell
```

```python
from cars.tasks import sync_catalog_task
sync_catalog_task.delay(1)
```

Replace `1` with the car ID. If `USE_CELERY=False`, use:

```python
sync_catalog_task(1)
```

## 8. Meta Authentication use case

If Meta does not show `Authentication and Account Creation`, use:

1. Meta Developer Dashboard -> your app -> Use Cases.
2. Add `Facebook Login for Business` if available.
3. If not available, add `Other`.
4. Add permissions `email` and `public_profile`.

Those permissions cover basic Facebook login. Catalog sync and ads need business/page/catalog permissions separately.
