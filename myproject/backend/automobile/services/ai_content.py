from common.ai_client import generate_json
from common.ai_prompts import AUTOMOTIVE_MARKETING_SYSTEM, omni_content_json_prompt
from common.content_schema import normalize_vehicle_content
from ..models import AutomobileContent


def generate_content(auto):
    try:
        data = generate_json(
            prompt=omni_content_json_prompt(auto),
            system=AUTOMOTIVE_MARKETING_SYSTEM,
            temperature=0.75,
        )
        normalized = normalize_vehicle_content(data, content_type="vehicle_marketing_package", source="automobile", vehicle=auto)
        content = AutomobileContent.objects.create(
            automobile=auto,
            fb_post=normalized.get("facebook_post", ""),
            content_post=normalized.get("main_post", ""),
            reel_caption=normalized.get("reel_caption", ""),
            story_caption="\n".join(normalized.get("story_lines", [])) or normalized.get("story_copy", ""),
            short_video_script=normalized.get("short_video_script", ""),
            youtube_title=(normalized.get("youtube_title", "") or "")[:255],
            youtube_description=normalized.get("youtube_description", ""),
            hashtags=normalized.get("hashtags", []) if isinstance(normalized.get("hashtags", []), list) else [],
            ai_content_json=normalized,
            ai_media_json={},
        )
        auto.status = "generated"
        auto.active_content = content
        auto.save()
        return content
    except Exception:
        fallback = AutomobileContent.objects.create(
            automobile=auto,
            fb_post=auto.description or auto.title,
            content_post=auto.description or auto.title,
            reel_caption=auto.description or auto.title,
            story_caption=auto.description or auto.title,
            youtube_title=(auto.title or "")[:255],
            youtube_description=auto.description or "",
            hashtags=[],
            ai_content_json=normalize_vehicle_content(
                {
                    "main_post": auto.description or auto.title,
                    "facebook_post": auto.description or auto.title,
                    "story_copy": auto.description or auto.title,
                    "reel_caption": auto.description or auto.title,
                },
                content_type="vehicle_marketing_package",
                source="automobile.fallback",
                vehicle=auto,
            ),
            ai_media_json={},
        )
        auto.status = "generated"
        auto.active_content = fallback
        auto.save()
        return fallback
