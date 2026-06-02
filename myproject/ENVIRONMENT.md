# Environment Setup

Use the env template that matches your target:

- Local development: copy `backend/.env.local.example` to `backend/.env`
- Production/deploy: copy `backend/.env.production.example` to `backend/.env`
- General reference: `backend/.env.example`

## Mandatory keys by area

### Text AI
At least one text provider key should be set:

- `OPENROUTER_API_KEY`
- `GROQ_API_KEY`
- `GEMINI_API_KEY`

Recommended provider order:

- `AI_PROVIDER=openrouter`
- `AI_FALLBACK_PROVIDERS=openrouter,groq,gemini,local`

### Media AI
At least one media provider key should be set for real image/video generation:

- `GEMINI_API_KEY` for Gemini image
- `FAL_KEY` for fal
- `REPLICATE_API_TOKEN` for Replicate
- `HUGGINGFACE_API_TOKEN` for Hugging Face

Recommended media order:

- `MEDIA_PROVIDER_ORDER=gemini_image,fal,replicate,huggingface,local`
- `MEDIA_IMAGE_PROVIDER_ORDER=gemini_image,fal,replicate,huggingface,local`
- `MEDIA_VIDEO_PROVIDER_ORDER=fal,replicate,huggingface,local`

### Meta publish
Required for Facebook / Instagram publish:

- `FACEBOOK_APP_ID`
- `FACEBOOK_APP_SECRET`
- `FACEBOOK_ACCESS_TOKEN`
- `FACEBOOK_PAGE_ID`
- `INSTAGRAM_BUSINESS_ID`

Optional but commonly used:

- `FACEBOOK_API_VERSION`
- `META_CATALOG_ID`
- `META_PIXEL_ID`
- `FB_AD_ACCOUNT_ID`

### YouTube publish
Required for YouTube upload/publish:

- `YOUTUBE_CREDENTIALS` or `YOUTUBE_TOKEN_FILE`
- `YOUTUBE_CLIENT_SECRET_FILE`
- `YOUTUBE_CHANNEL_ID`

Optional multi-channel support:

- `YOUTUBE_CHANNEL_1_NAME`
- `YOUTUBE_CHANNEL_1_ID`
- `YOUTUBE_CREDENTIALS_1`
- `YOUTUBE_CHANNEL_2_NAME`
- `YOUTUBE_CHANNEL_2_ID`
- `YOUTUBE_CREDENTIALS_2`

## Local defaults

For local development, these are usually enough:

- `DEBUG=True`
- `ALLOWED_HOSTS=127.0.0.1,localhost`
- `CORS_ALLOW_ALL_ORIGINS=True`
- `CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173`
- `REDIS_URL=redis://localhost:6380/0`
- `USE_CELERY=False`

## Notes

- `backend/token.js` and `backend/token.json` are both supported for YouTube credentials.
- `backend/client_secret.json` is the default YouTube OAuth client secret file.
- The project stores normalized AI output on model rows using `ai_content_json` and `ai_media_json`, so publish jobs can reuse the same structure consistently.
