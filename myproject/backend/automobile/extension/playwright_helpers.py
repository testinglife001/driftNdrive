from __future__ import annotations

import os
from pathlib import Path

from django.conf import settings

try:
    from fake_useragent import UserAgent
except Exception:  # pragma: no cover
    UserAgent = None


DEFAULT_USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:127.0) Gecko/20100101 Firefox/127.0",
]


def get_user_agent(explicit: str = "") -> str:
    if explicit:
        return explicit
    env = os.getenv("AUTOMATION_USER_AGENT", "").strip()
    if env:
        return env
    if UserAgent:
        try:
            return UserAgent().random
        except Exception:
            pass
    return DEFAULT_USER_AGENTS[0]


def path_from_settings(value: str | Path | None, default: str) -> Path:
    raw = str(value or default).strip()
    path = Path(raw)
    if not path.is_absolute():
        base_dir = Path(getattr(settings, "BASE_DIR", Path(__file__).resolve().parents[3]))
        path = base_dir / path
    return path


def browser_launch_args() -> list[str]:
    return [
        "--disable-blink-features=AutomationControlled",
        "--disable-dev-shm-usage",
        "--no-sandbox",
        "--disable-extensions",
        "--disable-infobars",
        "--disable-notifications",
        "--disable-popup-blocking",
    ]


def viewport() -> dict[str, int]:
    return {
        "width": int(os.getenv("AUTOMATION_VIEWPORT_WIDTH", "1365")),
        "height": int(os.getenv("AUTOMATION_VIEWPORT_HEIGHT", "768")),
    }

