from __future__ import annotations

from typing import Any


def _as_list(value: Any) -> list[str]:
    if not value:
        return []
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    if isinstance(value, tuple):
        return [str(item).strip() for item in value if str(item).strip()]
    if isinstance(value, str):
        parts = [part.strip() for part in value.replace("\r", "\n").split("\n")]
        cleaned = []
        for part in parts:
            if not part:
                continue
            subparts = [s.strip() for s in part.split(",") if s.strip()]
            cleaned.extend(subparts or [part])
        return cleaned
    return [str(value).strip()] if str(value).strip() else []


def _as_text(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, (list, tuple)):
        return "\n".join(str(item).strip() for item in value if str(item).strip())
    return str(value).strip()


def _first_non_empty(*values: Any) -> str:
    for value in values:
        text = _as_text(value)
        if text:
            return text
    return ""


def _story_lines_from_text(text: str) -> list[str]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    if lines:
        return lines
    if text:
        return [text]
    return []


def normalize_vehicle_content(data: dict[str, Any] | None, *, content_type: str, source: str = "", vehicle: Any = None) -> dict[str, Any]:
    data = dict(data or {})
    main_post = _first_non_empty(data.get("main_post"), data.get("facebook_post"), data.get("caption"), data.get("content_post"))
    boost_ad = _first_non_empty(data.get("boost_ad"), data.get("facebook_boost_ad"), data.get("short_ad"), data.get("ad_copy"))
    story_copy = _first_non_empty(data.get("story_copy"), data.get("story_text"), data.get("story_caption"))
    reel_caption = _first_non_empty(data.get("reel_caption"), data.get("instagram_reel_caption"))
    marketplace_copy = _first_non_empty(data.get("marketplace_copy"), data.get("marketplace_text"))
    youtube_title = _first_non_empty(data.get("youtube_title"))
    youtube_description = _first_non_empty(data.get("youtube_description"))
    short_video_script = _first_non_empty(data.get("short_video_script"), data.get("video_script"))
    image_prompt = _first_non_empty(
        data.get("image_prompt"),
        data.get("banner_prompt"),
        data.get("product_image_prompt"),
        data.get("poster_prompt"),
    )
    video_prompt = _first_non_empty(
        data.get("video_prompt"),
        data.get("cinematic_video_prompt"),
        data.get("product_video_prompt"),
        data.get("story_video_prompt"),
    )
    hashtags = _as_list(data.get("hashtags"))

    if not main_post and vehicle is not None:
        title = _first_non_empty(getattr(vehicle, "title", ""), getattr(vehicle, "name", ""), getattr(vehicle, "model", ""))
        main_post = title or "Premium automotive content"
    if not boost_ad:
        boost_ad = main_post
    if not marketplace_copy:
        marketplace_copy = main_post
    if not youtube_title and vehicle is not None:
        youtube_title = _first_non_empty(
            getattr(vehicle, "title", ""),
            getattr(vehicle, "name", ""),
            getattr(vehicle, "model", ""),
        )[:90]

    story_lines = _story_lines_from_text(story_copy)
    reel_hooks = _as_list(data.get("reel_hooks"))
    if not reel_hooks and reel_caption:
        reel_hooks = [reel_caption]

    normalized = {
        "schema_version": "1.0",
        "content_type": content_type,
        "source": source,
        "main_post": main_post,
        "facebook_post": _first_non_empty(data.get("facebook_post"), main_post),
        "boost_ad": boost_ad,
        "short_ad": _first_non_empty(data.get("short_ad"), boost_ad),
        "story_copy": story_copy,
        "story_lines": story_lines,
        "reel_caption": reel_caption,
        "reel_hooks": reel_hooks,
        "marketplace_copy": marketplace_copy,
        "youtube_title": youtube_title,
        "youtube_description": youtube_description,
        "short_video_script": short_video_script,
        "image_prompt": image_prompt,
        "banner_prompt": _first_non_empty(data.get("banner_prompt"), image_prompt),
        "product_image_prompt": _first_non_empty(data.get("product_image_prompt"), image_prompt),
        "video_prompt": video_prompt,
        "cinematic_video_prompt": _first_non_empty(data.get("cinematic_video_prompt"), video_prompt),
        "product_video_prompt": _first_non_empty(data.get("product_video_prompt"), video_prompt),
        "hashtags": hashtags,
        "cta": _first_non_empty(data.get("cta")),
        "platforms": ["facebook", "instagram", "marketplace", "youtube", "story", "reel"],
        "raw": data,
    }
    return normalized
