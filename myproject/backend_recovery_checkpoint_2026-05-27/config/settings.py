import os
import cloudinary
from pathlib import Path
from datetime import timedelta
from dotenv import load_dotenv
from google.oauth2.credentials import Credentials
from celery.schedules import crontab

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.getenv("SECRET_KEY", "django-insecure-change-me")
DEBUG = True

ALLOWED_HOSTS = ["127.0.0.1", "localhost"]

CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if origin.strip()
]

CORS_ALLOW_ALL_ORIGINS = True

CSRF_TRUSTED_ORIGINS = [
   # "https://3648-103-143-139-176.ngrok-free.app"
]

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
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")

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

_token_path = BASE_DIR / "token.json"
YOUTUBE_CREDENTIALS = Credentials.from_authorized_user_file(_token_path) if _token_path.exists() else None
YOUTUBE_CHANNEL_ID = "UCV_NFy-QnOZ1lO_pqdgjo7w"

SERPAPI_API_KEY = os.getenv("SERPAPI_API_KEY")
# SERPAPI_API_KEY = os.getenv("SERPAPI_API_KEY")

SITE_BASE_URL = os.getenv("SITE_BASE_URL", "").rstrip("/")

# Celery
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6380/0")
CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", REDIS_URL)
CELERY_RESULT_BACKEND = os.getenv("CELERY_RESULT_BACKEND", "redis://localhost:6380/1")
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
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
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
    "django.contrib.auth.backends.ModelBackend",
]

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
        "anon": "5/minute",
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

CORS_ALLOW_ALL_ORIGINS = True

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
