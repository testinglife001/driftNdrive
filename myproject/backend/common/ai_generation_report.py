from __future__ import annotations

from collections import Counter
from typing import Any

from django.apps import apps


TRACKED_MODELS = [
    ("automobile", "AutomobileContent", "automobile"),
    ("automobile", "Automobile", "automobile"),
    ("autovehicle", "AutoVehicle", "autovehicle"),
    ("cars", "Car", "cars"),
    ("vehicle_ads", "VehicleAd", "vehicle_ads"),
]


def _safe_model(app_label: str, model_name: str):
    try:
        return apps.get_model(app_label, model_name)
    except LookupError:
        return None


def _first_text(*values: Any) -> str:
    for value in values:
        if value is None:
            continue
        text = str(value).strip()
        if text:
            return text
    return ""


def _display_name(obj: Any) -> str:
    automobile = getattr(obj, "automobile", None)
    if automobile is not None:
        return _display_name(automobile)
    return _first_text(
        getattr(obj, "display_name", ""),
        getattr(obj, "title", ""),
        " ".join(
            part
            for part in [
                str(getattr(obj, "year", "") or ""),
                str(getattr(obj, "make", "") or ""),
                str(getattr(obj, "model", "") or ""),
            ]
            if part
        ),
        str(obj),
    )


def _generation_meta(blob: Any) -> dict[str, Any]:
    if not isinstance(blob, dict):
        return {}
    for key in ("_ai_generation", "ai_generation", "generation"):
        value = blob.get(key)
        if isinstance(value, dict):
            return value
    raw = blob.get("raw")
    if isinstance(raw, dict):
        return _generation_meta(raw)
    provider = blob.get("provider")
    model = blob.get("model")
    if provider or model:
        return {"provider": provider or "unknown", "model": model or "unknown"}
    return {}


def _content_snippet(blob: Any, obj: Any) -> str:
    if isinstance(blob, dict):
        return _first_text(
            blob.get("main_post"),
            blob.get("facebook_post"),
            blob.get("boost_ad"),
            blob.get("marketplace_copy"),
            blob.get("prompt"),
            blob.get("url"),
            blob.get("path"),
        )[:220]
    return _first_text(
        getattr(obj, "generated_main_post", ""),
        getattr(obj, "generated_post", ""),
        getattr(obj, "content_post", ""),
        getattr(obj, "fb_post", ""),
        getattr(obj, "description", ""),
    )[:220]


def _content_item(obj: Any, *, app_label: str, model_name: str, source: str, blob: Any) -> dict[str, Any]:
    meta = _generation_meta(blob)
    return {
        "app": app_label,
        "model_name": model_name,
        "object_id": obj.pk,
        "source": source,
        "vehicle": _display_name(obj),
        "kind": "text",
        "provider": meta.get("provider") or "unknown",
        "model": meta.get("model") or "unknown",
        "fallback_from": meta.get("fallback_from", []),
        "status": getattr(obj, "status", getattr(obj, "publish_status", "")),
        "created_at": getattr(obj, "created_at", None),
        "updated_at": getattr(obj, "updated_at", None),
        "snippet": _content_snippet(blob, obj),
    }


def _media_items(obj: Any, *, app_label: str, model_name: str, source: str, blob: Any) -> list[dict[str, Any]]:
    if not isinstance(blob, dict):
        return []
    items = []
    for media_kind, payload in blob.items():
        if not isinstance(payload, dict):
            continue
        meta = _generation_meta(payload)
        if not meta:
            continue
        items.append(
            {
                "app": app_label,
                "model_name": model_name,
                "object_id": obj.pk,
                "source": source,
                "vehicle": _display_name(obj),
                "kind": media_kind,
                "provider": meta.get("provider") or "unknown",
                "model": meta.get("model") or "unknown",
                "fallback_from": meta.get("fallback_from", []),
                "status": getattr(obj, "status", getattr(obj, "publish_status", "")),
                "created_at": getattr(obj, "created_at", None),
                "updated_at": getattr(obj, "updated_at", None),
                "snippet": _content_snippet(payload, obj),
            }
        )
    return items


def _serialize_dt(value: Any) -> str:
    return value.isoformat() if hasattr(value, "isoformat") else ""


def _sort_value(item: dict[str, Any]) -> str:
    return _serialize_dt(item.get("created_at")) or _serialize_dt(item.get("updated_at")) or ""


def build_ai_generation_report(*, limit: int = 200) -> dict[str, Any]:
    items: list[dict[str, Any]] = []

    for app_label, model_name, source in TRACKED_MODELS:
        model = _safe_model(app_label, model_name)
        if model is None:
            continue

        qs = model.objects.all()
        order_field = "-created_at" if any(field.name == "created_at" for field in model._meta.fields) else "-id"
        for obj in qs.order_by(order_field)[:limit]:
            content_blob = getattr(obj, "ai_content_json", None)
            if content_blob:
                items.append(
                    _content_item(
                        obj,
                        app_label=app_label,
                        model_name=model_name,
                        source=source,
                        blob=content_blob,
                    )
                )

            media_blob = getattr(obj, "ai_media_json", None)
            items.extend(
                _media_items(
                    obj,
                    app_label=app_label,
                    model_name=model_name,
                    source=source,
                    blob=media_blob,
                )
            )

    items.sort(key=_sort_value, reverse=True)
    items = items[:limit]

    provider_counts = Counter(item["provider"] for item in items)
    model_counts = Counter(f"{item['provider']}::{item['model']}" for item in items)

    return {
        "total": len(items),
        "by_provider": [{"provider": key, "count": value} for key, value in provider_counts.most_common()],
        "by_provider_model": [
            {
                "provider": key.split("::", 1)[0],
                "model": key.split("::", 1)[1],
                "count": value,
            }
            for key, value in model_counts.most_common()
        ],
        "items": [
            {
                **item,
                "created_at": _serialize_dt(item.get("created_at")),
                "updated_at": _serialize_dt(item.get("updated_at")),
            }
            for item in items
        ],
    }
