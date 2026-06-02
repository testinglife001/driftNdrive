# ─── Add these to marketplace/settings.py ────────────────────────────────────

import os
import cloudinary
from pathlib import Path
from dotenv import load_dotenv
load_dotenv()

# ── INSTALLED_APPS (ORDER MATTERS) ────────────────────────────────────────────
# cloudinary_storage MUST come before django.contrib.staticfiles
INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "cloudinary_storage",            # ← BEFORE staticfiles
    "django.contrib.staticfiles",
    "cloudinary",                    # ← AFTER staticfiles
    "rest_framework",
    "rest_framework.authtoken",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    "django_filters",
    "django_celery_beat",
    # your apps:
    "accounts",
    "category",
    "shop",
    "cars",
    "marketing",
]

# ── CLOUDINARY ────────────────────────────────────────────────────────────────
CLOUDINARY_STORAGE = {
    "CLOUD_NAME": os.getenv("CLOUDINARY_CLOUD_NAME"),
    "API_KEY":    os.getenv("CLOUDINARY_API_KEY"),
    "API_SECRET": os.getenv("CLOUDINARY_API_SECRET"),
}
DEFAULT_FILE_STORAGE = "cloudinary_storage.storage.MediaCloudinaryStorage"

cloudinary.config(
    cloud_name = os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key    = os.getenv("CLOUDINARY_API_KEY"),
    api_secret = os.getenv("CLOUDINARY_API_SECRET"),
    secure     = True,
)

# ── AI ────────────────────────────────────────────────────────────────────────
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

# ── CELERY ────────────────────────────────────────────────────────────────────
CELERY_BROKER_URL     = os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/0")
CELERY_RESULT_BACKEND = os.getenv("CELERY_RESULT_BACKEND", "redis://localhost:6379/0")
CELERY_TIMEZONE       = "Asia/Dhaka"
CELERY_BEAT_SCHEDULE  = {
    "daily-catalog-sync": {
        "task":     "marketing.tasks.sync_all_catalog_listings",
        "schedule": 86400,  # every 24 hours
    },
}
