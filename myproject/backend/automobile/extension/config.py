from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from django.conf import settings


def _bool_env(name: str, default: bool = False) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


def _int_env(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except Exception:
        return default


def _path_env(name: str, default: str) -> Path:
    raw = os.getenv(name, default).strip()
    path = Path(raw)
    if not path.is_absolute():
        base_dir = Path(getattr(settings, "BASE_DIR", Path(__file__).resolve().parents[3]))
        path = base_dir / path
    return path


@dataclass(slots=True)
class BrowserAutomationConfig:
    headless: bool = field(default_factory=lambda: _bool_env("AUTOMATION_HEADLESS", True))
    debug: bool = field(default_factory=lambda: _bool_env("AUTOMATION_DEBUG", False))
    reuse_session: bool = field(default_factory=lambda: _bool_env("AUTOMATION_REUSE_SESSION", True))
    persistent_context: bool = field(default_factory=lambda: _bool_env("AUTOMATION_PERSISTENT_CONTEXT", True))
    stealth: bool = field(default_factory=lambda: _bool_env("AUTOMATION_STEALTH", True))
    timeout_ms: int = field(default_factory=lambda: _int_env("AUTOMATION_TIMEOUT_MS", 45_000))
    retry_count: int = field(default_factory=lambda: _int_env("AUTOMATION_RETRY_COUNT", 3))
    retry_delay_ms: int = field(default_factory=lambda: _int_env("AUTOMATION_RETRY_DELAY_MS", 700))
    slow_mo_ms: int = field(default_factory=lambda: _int_env("AUTOMATION_SLOW_MO_MS", 0))
    delay_min_ms: int = field(default_factory=lambda: _int_env("AUTOMATION_DELAY_MIN_MS", 40))
    delay_max_ms: int = field(default_factory=lambda: _int_env("AUTOMATION_DELAY_MAX_MS", 120))
    viewport_width: int = field(default_factory=lambda: _int_env("AUTOMATION_VIEWPORT_WIDTH", 1365))
    viewport_height: int = field(default_factory=lambda: _int_env("AUTOMATION_VIEWPORT_HEIGHT", 768))
    locale: str = os.getenv("AUTOMATION_LOCALE", "en-US").strip()
    timezone_id: str = os.getenv("AUTOMATION_TIMEZONE", "Asia/Dhaka").strip()
    user_agent: str = os.getenv("AUTOMATION_USER_AGENT", "").strip()
    browser_executable_path: str = os.getenv("BROWSER_EXECUTABLE_PATH", "").strip()
    browser_channel: str = os.getenv("AUTOMATION_BROWSER_CHANNEL", "chrome").strip() or "chrome"
    profile_path: str = os.getenv("AUTOMATION_PROFILE_PATH", "").strip()
    target_url: str = os.getenv("AUTOMATION_TARGET_URL", "").strip()
    storage_state_path: Path = field(default_factory=lambda: _path_env("AUTOMATION_STORAGE_STATE", "logs/automation/storage_state.json"))
    user_data_dir: Path = field(default_factory=lambda: _path_env("AUTOMATION_USER_DATA_DIR", "logs/automation/user_data"))
    temp_dir: Path = field(default_factory=lambda: _path_env("AUTOMATION_TEMP_DIR", "logs/automation/tmp"))
    screenshot_dir: Path = field(default_factory=lambda: _path_env("AUTOMATION_SCREENSHOT_DIR", "logs/screenshots"))
    html_dump_dir: Path = field(default_factory=lambda: _path_env("AUTOMATION_HTML_DUMP_DIR", "logs/debug"))
    log_dir: Path = field(default_factory=lambda: _path_env("AUTOMATION_LOG_DIR", "logs"))
    facebook_group_urls: list[str] = field(
        default_factory=lambda: [item.strip() for item in os.getenv("FACEBOOK_GROUP_URLS", "").split(",") if item.strip()]
    )
    facebook_publish_wait_ms: int = field(default_factory=lambda: _int_env("FACEBOOK_PUBLISH_WAIT_MS", 7_000))
    max_upload_images: int = field(default_factory=lambda: _int_env("AUTOMATION_MAX_UPLOAD_IMAGES", 12))
    capture_html_on_failure: bool = field(default_factory=lambda: _bool_env("AUTOMATION_CAPTURE_HTML", True))
    capture_screenshot_on_failure: bool = field(default_factory=lambda: _bool_env("AUTOMATION_CAPTURE_SCREENSHOT", True))
    allow_injection: bool = field(default_factory=lambda: _bool_env("AUTOMATION_ALLOW_FIELD_INJECTION", True))

    @classmethod
    def from_options(cls, **overrides):
        config = cls()
        for key, value in overrides.items():
            if value is not None and hasattr(config, key):
                setattr(config, key, value)
        return config
