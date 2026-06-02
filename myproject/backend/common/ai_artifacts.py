from __future__ import annotations

from typing import Any


def _set_if_present(obj: Any, field_name: str, value: Any) -> bool:
    if hasattr(obj, field_name):
        setattr(obj, field_name, value)
        return True
    return False


def _merged_dict(existing: Any, key: str, value: Any) -> dict[str, Any]:
    payload = existing if isinstance(existing, dict) else {}
    payload = dict(payload)
    payload[key] = value
    return payload


def _merge_content_blob(obj: Any, field_name: str, key: str, content: dict[str, Any]) -> None:
    current = getattr(obj, field_name, {})
    _set_if_present(obj, field_name, _merged_dict(current, key, content))


def persist_normalized_ai_content(obj: Any, content: dict[str, Any], *, save: bool = True) -> dict[str, Any]:
    content = dict(content or {})
    _set_if_present(obj, "ai_content_json", content)
    _set_if_present(obj, "ai_content_schema", content)
    _set_if_present(obj, "generated_ai_content", content)
    _merge_content_blob(obj, "metadata", "ai_content", content)
    _merge_content_blob(obj, "result", "ai_content", content)
    _merge_content_blob(obj, "payload", "ai_content", content)

    if save and hasattr(obj, "save"):
        update_fields = []
        for field_name in ("ai_content_json", "ai_content_schema", "generated_ai_content", "metadata", "result", "payload"):
            if hasattr(obj, field_name):
                update_fields.append(field_name)
        if update_fields:
            try:
                obj.save(update_fields=list(dict.fromkeys(update_fields)))
            except TypeError:
                obj.save()
        else:
            obj.save()
    return content


def attach_media_artifact(obj: Any, *, kind: str, data: dict[str, Any], save: bool = True) -> dict[str, Any]:
    data = dict(data or {})
    field_map = {
        "banner": ["generated_banner_json", "banner_json", "ai_banner_json"],
        "story_image": ["generated_story_image_json", "story_image_json", "ai_story_image_json"],
        "product_image": ["generated_product_image_json", "product_image_json", "ai_product_image_json"],
        "video": ["generated_video_json", "video_json", "ai_video_json"],
        "reel": ["generated_reel_json", "reel_json", "ai_reel_json"],
    }
    for field_name in field_map.get(kind, []):
        _set_if_present(obj, field_name, data)
    _set_if_present(obj, "ai_media_json", _merged_dict(getattr(obj, "ai_media_json", {}), kind, data))

    if hasattr(obj, "save") and save:
        update_fields = [field_name for field_name in ("ai_media_json",) if hasattr(obj, field_name)]
        if update_fields:
            try:
                obj.save(update_fields=update_fields)
            except TypeError:
                obj.save()
        else:
            obj.save()
    return data
