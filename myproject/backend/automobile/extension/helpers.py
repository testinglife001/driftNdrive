from __future__ import annotations

import re
from decimal import Decimal
from pathlib import Path
from typing import Any, Iterable

from django.conf import settings


def normalize_text(value: Any) -> str:
    return re.sub(r"\s+", " ", str(value or "").strip().lower())


def compact_text(value: Any) -> str:
    return re.sub(r"[^a-z0-9]+", " ", normalize_text(value)).strip()


def safe_filename(value: str) -> str:
    value = normalize_text(value)
    value = re.sub(r"[^a-z0-9._-]+", "_", value)
    return value.strip("_") or "file"


def ensure_dir(path: Path) -> Path:
    path.mkdir(parents=True, exist_ok=True)
    return path


def dedupe(values: Iterable[str]) -> list[str]:
    return list(dict.fromkeys([item for item in values if item]))


def first_non_empty(*values: Any) -> str:
    for value in values:
        text = str(value or "").strip()
        if text:
            return text
    return ""


def coerce_vehicle_type(value: str | None) -> str:
    normalized = normalize_text(value)
    if "van" in normalized:
        return "Van"
    return "Car"


def normalize_image_urls(values: Iterable[Any]) -> list[str]:
    urls = []
    for value in values or []:
        text = str(value or "").strip()
        if text and text not in urls:
            urls.append(text)
    return urls


def format_price(value: Any, currency: str = "BDT") -> str:
    if value in (None, "", 0, "0"):
        return ""
    try:
        return f"{currency} {Decimal(str(value)):,.0f}"
    except Exception:
        return f"{currency} {value}"


def resolve_base_dir() -> Path:
    return Path(getattr(settings, "BASE_DIR", Path(__file__).resolve().parents[3]))

