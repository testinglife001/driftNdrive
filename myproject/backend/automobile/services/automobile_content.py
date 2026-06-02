from common.ai_client import generate_json
from common.ai_prompts import AUTOMOTIVE_MARKETING_SYSTEM, omni_content_json_prompt
from common.content_schema import normalize_vehicle_content


def generate_automobile_content(auto):
    data = generate_json(
        prompt=omni_content_json_prompt(auto),
        system=AUTOMOTIVE_MARKETING_SYSTEM,
        temperature=0.75,
    )
    normalized = normalize_vehicle_content(data, content_type="vehicle_marketing_package", source="automobile", vehicle=auto)

    auto.fb_post = normalized.get("facebook_post", "")
    auto.reel_caption = normalized.get("reel_caption", "")
    auto.story_text = normalized.get("story_copy", "")
    auto.ad_copy = normalized.get("boost_ad", "")
    auto.marketplace_text = normalized.get("marketplace_copy", "")
    auto.youtube_title = normalized.get("youtube_title", "")
    auto.youtube_description = normalized.get("youtube_description", "")
    auto.hashtags = normalized.get("hashtags", []) if isinstance(normalized.get("hashtags", []), list) else []
    auto.ai_content_json = normalized
    auto.ai_media_json = {}
    auto.status = "generated"
    auto.save()
    return normalized
