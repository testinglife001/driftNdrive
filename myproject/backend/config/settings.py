import json
import os
import re
import cloudinary
from pathlib import Path
from datetime import timedelta
from dotenv import load_dotenv
from google.oauth2.credentials import Credentials
from celery.schedules import crontab

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.getenv("SECRET_KEY", "django-insecure-change-me")
DEBUG = os.getenv("DEBUG", "False").strip().lower() in {"1", "true", "yes", "on"}

SITE_BASE_URL = os.getenv("SITE_BASE_URL", "").rstrip("/")

ALLOWED_HOSTS = ["127.0.0.1", "localhost"]
if SITE_BASE_URL:
    from urllib.parse import urlparse

    parsed_base_url = urlparse(SITE_BASE_URL)
    if parsed_base_url.hostname:
        ALLOWED_HOSTS.append(parsed_base_url.hostname)

CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if origin.strip()
]

CORS_ALLOW_ALL_ORIGINS = os.getenv("CORS_ALLOW_ALL_ORIGINS", "False").strip().lower() in {"1", "true", "yes", "on"}

CSRF_TRUSTED_ORIGINS = [SITE_BASE_URL] if SITE_BASE_URL else []

# Cloudinary
CLOUDINARY_STORAGE = {
    "CLOUD_NAME": os.getenv("CLOUDINARY_CLOUD_NAME", ""),
    "API_KEY": os.getenv("CLOUDINARY_API_KEY", ""),
    "API_SECRET": os.getenv("CLOUDINARY_API_SECRET", ""),
}

DEFAULT_FILE_STORAGE = "cloudinary_storage.storage.MediaCloudinaryStorage"

cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME", ""),
    api_key=os.getenv("CLOUDINARY_API_KEY", ""),
    api_secret=os.getenv("CLOUDINARY_API_SECRET", ""),
    secure=True,
)

# AI
AI_PROVIDER = os.getenv("AI_PROVIDER", "gemini").strip().lower()
AI_FALLBACK_PROVIDERS = [
    p.strip().lower()
    for p in os.getenv("AI_FALLBACK_PROVIDERS", "gemini,openrouter,groq").split(",")
    if p.strip()
]
AI_LOCAL_FALLBACK = os.getenv("AI_LOCAL_FALLBACK", "True").strip().lower() in {"1", "true", "yes", "on"}
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_API_KEYS = [
    key.strip()
    for key in os.getenv("GEMINI_API_KEYS", "").split(",")
    if key.strip()
]
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.0-flash").strip() or "gemini-2.0-flash"
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
OPENROUTER_MODELS = [
    model.strip()
    for model in os.getenv(
        "OPENROUTER_MODELS",
        "openrouter/free,meta-llama/llama-3.2-3b-instruct:free,mistralai/mistral-7b-instruct:free",
    ).split(",")
    if model.strip()
]
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODELS = [
    model.strip()
    for model in os.getenv(
        "GROQ_MODELS",
        "llama-3.1-8b-instant,llama3-70b-8192,mixtral-8x7b-32768",
    ).split(",")
    if model.strip()
]

# AI media generation
MEDIA_PROVIDER_ORDER = [
    provider.strip().lower()
    for provider in os.getenv("MEDIA_PROVIDER_ORDER", "gemini_image,huggingface,fal,replicate,local").split(",")
    if provider.strip()
]
MEDIA_IMAGE_PROVIDER_ORDER = [
    provider.strip().lower()
    for provider in os.getenv("MEDIA_IMAGE_PROVIDER_ORDER", "gemini_image,huggingface,fal,replicate,local").split(",")
    if provider.strip()
]
MEDIA_VIDEO_PROVIDER_ORDER = [
    provider.strip().lower()
    for provider in os.getenv("MEDIA_VIDEO_PROVIDER_ORDER", "huggingface,fal,replicate,local").split(",")
    if provider.strip()
]
MEDIA_REQUEST_TIMEOUT = int(os.getenv("MEDIA_REQUEST_TIMEOUT", "90") or 90)
GEMINI_IMAGE_MODEL = os.getenv("GEMINI_IMAGE_MODEL", "gemini-2.5-flash-image").strip() or "gemini-2.5-flash-image"
FAL_KEY = os.getenv("FAL_KEY", "")
FAL_IMAGE_MODEL = os.getenv("FAL_IMAGE_MODEL", "")
FAL_VIDEO_MODEL = os.getenv("FAL_VIDEO_MODEL", "")
REPLICATE_API_TOKEN = os.getenv("REPLICATE_API_TOKEN", "")
REPLICATE_IMAGE_VERSION = os.getenv("REPLICATE_IMAGE_VERSION", "")
REPLICATE_VIDEO_VERSION = os.getenv("REPLICATE_VIDEO_VERSION", "")
HUGGINGFACE_API_TOKEN = os.getenv("HUGGINGFACE_API_TOKEN", "")
HUGGINGFACE_IMAGE_MODEL = os.getenv("HUGGINGFACE_IMAGE_MODEL", "")
HUGGINGFACE_VIDEO_MODEL = os.getenv("HUGGINGFACE_VIDEO_MODEL", "")

# Meta / Facebook
FACEBOOK_APP_ID = os.getenv("FACEBOOK_APP_ID", "")
FACEBOOK_APP_SECRET = os.getenv("FACEBOOK_APP_SECRET", "")
FACEBOOK_PAGE_ID = os.getenv("FACEBOOK_PAGE_ID", "")
FACEBOOK_ACCESS_TOKEN = os.getenv("FACEBOOK_ACCESS_TOKEN", "")
FACEBOOK_API_VERSION = os.getenv("FACEBOOK_API_VERSION", "v25.0")
FACEBOOK_GRAPH_BASE_URL = f"https://graph.facebook.com/{FACEBOOK_API_VERSION}"
META_CATALOG_ID = os.getenv("META_CATALOG_ID", "")
META_PIXEL_ID = os.getenv("META_PIXEL_ID", "")
INSTAGRAM_BUSINESS_ID = os.getenv("INSTAGRAM_BUSINESS_ID", "")

def _resolve_backend_path(value):
    value = (value or "").strip()
    if not value:
        return None
    path = Path(value)
    if not path.is_absolute():
        path = BASE_DIR / path
    return path


def _load_json_or_js_object(path: Path):
    if not path or not path.exists():
        return None
    raw = path.read_text(encoding="utf-8").strip()
    if raw.startswith("module.exports"):
        match = re.search(r"module\.exports\s*=\s*(\{.*\})\s*;?\s*$", raw, re.DOTALL)
        if match:
            raw = match.group(1)
    elif raw.startswith("export default"):
        match = re.search(r"export default\s*(\{.*\})\s*;?\s*$", raw, re.DOTALL)
        if match:
            raw = match.group(1)
    raw = re.sub(r",(\s*[}\]])", r"\1", raw)
    raw = re.sub(r"([{\[,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:", r'\1"\2":', raw)
    return json.loads(raw)


def _youtube_credentials_from_path(path: Path):
    if not path or not path.exists():
        return None
    creds_data = _load_json_or_js_object(path)
    if not isinstance(creds_data, dict):
        return None
    expiry = None
    if creds_data.get("expiry"):
        try:
            from datetime import datetime

            expiry = datetime.fromisoformat(str(creds_data["expiry"]).replace("Z", "+00:00"))
        except Exception:
            expiry = None
    creds = Credentials(
        token=creds_data.get("token"),
        refresh_token=creds_data.get("refresh_token"),
        token_uri=creds_data.get("token_uri", "https://oauth2.googleapis.com/token"),
        client_id=creds_data.get("client_id"),
        client_secret=creds_data.get("client_secret"),
        scopes=creds_data.get("scopes", ["https://www.googleapis.com/auth/youtube.upload"]),
        universe_domain=creds_data.get("universe_domain", "googleapis.com"),
    )
    creds.expiry = expiry
    return creds


def _youtube_channel_configs():
    channels = []
    index = 1
    while True:
        token_file = os.getenv(f"YOUTUBE_CREDENTIALS_{index}", "").strip()
        channel_id = os.getenv(f"YOUTUBE_CHANNEL_{index}_ID", "").strip()
        if not token_file and not channel_id:
            break
        channels.append(
            {
                "name": os.getenv(f"YOUTUBE_CHANNEL_{index}_NAME", f"channel_{index}").strip() or f"channel_{index}",
                "channel_id": channel_id,
                "token_file": str(_resolve_backend_path(token_file)) if token_file else "",
            }
        )
        index += 1
    return channels


YOUTUBE_CHANNELS = _youtube_channel_configs()

_youtube_token_candidates = [
    os.getenv("YOUTUBE_CREDENTIALS", "").strip(),
    os.getenv("YOUTUBE_TOKEN_FILE", "").strip(),
    "token.js",
    "token.json",
]
_youtube_token_path = None
for candidate in _youtube_token_candidates:
    if not candidate:
        continue
    resolved = _resolve_backend_path(candidate)
    if resolved and resolved.exists():
        _youtube_token_path = resolved
        break
YOUTUBE_CREDENTIALS_PATH = _youtube_token_path
YOUTUBE_CREDENTIALS = _youtube_credentials_from_path(_youtube_token_path)
YOUTUBE_CHANNEL_ID = os.getenv("YOUTUBE_CHANNEL_ID", "")
YOUTUBE_CLIENT_SECRET_FILE = os.getenv("YOUTUBE_CLIENT_SECRET_FILE", "client_secret.json").strip() or "client_secret.json"
YOUTUBE_CLIENT_SECRET_PATH = _resolve_backend_path(YOUTUBE_CLIENT_SECRET_FILE)
FB_AD_ACCOUNT_ID = os.getenv("FB_AD_ACCOUNT_ID", os.getenv("FACEBOOK_AD_ACCOUNT_ID", "")).replace("act_", "")

SERPAPI_API_KEY = os.getenv("SERPAPI_API_KEY")
# SERPAPI_API_KEY = os.getenv("SERPAPI_API_KEY")

# Celery
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6380/0")
CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", REDIS_URL)
CELERY_RESULT_BACKEND = os.getenv("CELERY_RESULT_BACKEND", "redis://localhost:6380/1")
CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP = True
CELERY_ACCEPT_CONTENT = ["json"]
CELERY_TASK_SERIALIZER = "json"
CELERY_RESULT_SERIALIZER = "json"
CELERY_TIMEZONE = "Asia/Dhaka"
USE_CELERY = os.getenv("USE_CELERY", "False") == "True"

# Celery Beat Schedule
CELERY_BEAT_SCHEDULE = {
    "check-group-health-daily": {
        "task": "cars.tasks_groups.check_group_health_task",
        "schedule": crontab(hour=0, minute=1),  # Daily at 00:01
    },
    "release-quarantined-accounts": {
        "task": "cars.tasks_groups.release_quarantined_accounts_task",
        "schedule": crontab(hour="*/6"),  # Every 6 hours
    },
    "cleanup-old-drafts": {
        "task": "cars.tasks_groups.cleanup_old_drafts_task",
        "schedule": crontab(hour=2, minute=0),  # Daily at 02:00
    },
}

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",

    "cloudinary_storage",
    "cloudinary",

    "rest_framework",
    "rest_framework.authtoken",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    "django_filters",
    "django_celery_beat",
    "drf_spectacular",
    "channels",
    "social_django",

    "accounts.apps.AccountsConfig",
    "marketing.apps.MarketingConfig",
    "cars.apps.CarsConfig", 
    "engagement",
    "leads",
    "vehicle_ads",
    "collaboration",

    "automobile.apps.AutomobileConfig",
    "social_media_manager.apps.SocialMediaManagerConfig",
    'prospecting',
    
    'autovehicle',
    'mycars',
    'mycar'
]

# social_django ships with a legacy, squashed migration graph that is already
# reflected in the existing database. Disabling its migrations avoids graph
# conflicts during project bootstrap while keeping the package available at runtime.
MIGRATION_MODULES = {
    "social_django": None,
}

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "accounts.middleware.WorkspaceIPAllowlistMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
                "social_django.context_processors.backends",
                "social_django.context_processors.login_redirect",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels.layers.InMemoryChannelLayer",
    }
}

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "db.sqlite3",
        "OPTIONS": {
            "timeout": 60,
        },
    }
}

AUTH_USER_MODEL = "accounts.User"

AUTHENTICATION_BACKENDS = [
    "social_core.backends.facebook.FacebookOAuth2",
    "django.contrib.auth.backends.ModelBackend",
]

SOCIAL_AUTH_FACEBOOK_KEY = os.getenv("FACEBOOK_APP_ID")
SOCIAL_AUTH_FACEBOOK_SECRET = os.getenv("FACEBOOK_APP_SECRET")
SOCIAL_AUTH_FACEBOOK_SCOPE = ["email"]
SOCIAL_AUTH_FACEBOOK_PROFILE_EXTRA_PARAMS = {
    "fields": "id, name, email"
}
SOCIAL_AUTH_USER_MODEL = "accounts.User"
SOCIAL_AUTH_RAISE_EXCEPTIONS = False

SOCIAL_AUTH_PIPELINE = (
    "social_core.pipeline.social_auth.social_details",
    "social_core.pipeline.social_auth.social_uid",
    "social_core.pipeline.social_auth.auth_allowed",
    "social_core.pipeline.social_auth.social_user",
    "social_core.pipeline.user.get_username",
    "social_core.pipeline.social_auth.associate_by_email",  # Associate social account with existing user by email
    "social_core.pipeline.user.create_user",
    "social_core.pipeline.social_auth.associate_user",
    "social_core.pipeline.social_auth.load_extra_data",
    "social_core.pipeline.user.user_details",
)

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STATICFILES_STORAGE = "whitenoise.storage.CompressedManifestStaticFilesStorage"

MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticatedOrReadOnly",
    ),
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
        "rest_framework.throttling.ScopedRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": os.getenv("ANON_RATE_LIMIT", "1000/day"),
        "user": "1000/day",
        "generate_ad": os.getenv("GENERATE_RATE_LIMIT", "10/hour"),
    },
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ],
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 12,
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
}

# Allow Chrome extensions to access the API
CORS_ALLOWED_ORIGIN_REGEXES = [
    r"^chrome-extension://.*$",
]

# FB Group Automation Settings
FB_ACCOUNTS_POOL = []
PROXY_POOL = []
POST_DELAY_MIN_MINUTES = 10
POST_DELAY_MAX_MINUTES = 30
MAX_GROUPS_PER_DAY = 8

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Asia/Dhaka"
USE_I18N = True
USE_TZ = True

SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "SAMEORIGIN"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

SESSION_COOKIE_HTTPONLY = True
CSRF_COOKIE_HTTPONLY = True

os.makedirs(BASE_DIR / "logs", exist_ok=True)

ENABLE_FILE_LOGS = os.getenv("ENABLE_FILE_LOGS", "False") == "True"
ENABLE_FILE_LOGS = ENABLE_FILE_LOGS and os.name != "nt"

_root_handlers = ["console"] + (["file"] if ENABLE_FILE_LOGS else [])

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "verbose": {
            "format": "[{asctime}] {levelname} {name} {process:d} {thread:d} {message}",
            "style": "{",
        },
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "verbose",
        },
        **({
            "file": {
                "class": "logging.handlers.RotatingFileHandler",
                "filename": BASE_DIR / "logs" / "app.log",
                "maxBytes": 5 * 1024 * 1024,
                "backupCount": 5,
                "formatter": "verbose",
            }
        } if ENABLE_FILE_LOGS else {}),
    },
    "root": {
        "handlers": _root_handlers,
        "level": "INFO",
    },
    "loggers": {
        "cars": {
            "handlers": _root_handlers,
            "level": "DEBUG" if DEBUG else "INFO",
            "propagate": False,
        },
        "vehicle_ads": {
            "handlers": _root_handlers,
            "level": "DEBUG" if DEBUG else "INFO",
            "propagate": False,
        },
        "django": {
            "handlers": _root_handlers,
            "level": "INFO",
            "propagate": False,
        },
    },
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Dhaka Wheels API",
    "DESCRIPTION": "Cars, AI content, Facebook publishing, and catalog sync",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
}
