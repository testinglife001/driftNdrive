from common.ai_client import generate_json
from common.ai_prompts import AUTOMOTIVE_MARKETING_SYSTEM, omni_content_json_prompt
from common.content_schema import normalize_vehicle_content


class AIContentError(Exception):
    pass


def generate_car_marketing_content(car) -> dict:
    try:
        data = generate_json(
            prompt=omni_content_json_prompt(car),
            system=AUTOMOTIVE_MARKETING_SYSTEM,
            temperature=0.75,
        )
    except Exception as exc:
        raise AIContentError(f"AI generation failed: {exc}") from exc

    required_keys = [
        "main_post",
        "boost_ad",
        "story_copy",
        "reel_caption",
        "marketplace_copy",
        "hashtags",
    ]
    for key in required_keys:
        if key not in data:
            data[key] = [] if key == "hashtags" else ""
    return normalize_vehicle_content(data, content_type="vehicle_marketing_package", source="cars", vehicle=car)
