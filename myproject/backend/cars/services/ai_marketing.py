import json

from common.ai_client import generate_text
from common.content_schema import normalize_vehicle_content
from common.ai_prompts import AUTOMOTIVE_MARKETING_SYSTEM, omni_content_json_prompt


def generate_car_marketing(car):
    text = generate_text(
        prompt=omni_content_json_prompt(car),
        system=AUTOMOTIVE_MARKETING_SYSTEM,
        temperature=0.8,
    )
    try:
        payload = json.loads(text)
    except Exception:
        payload = {"main_post": text, "facebook_post": text, "raw_text": text}
    normalized = normalize_vehicle_content(
        payload,
        content_type="car_marketing_package",
        source="cars.ai_marketing",
        vehicle=car,
    )
    normalized["raw"] = {"text": text}
    return normalized

