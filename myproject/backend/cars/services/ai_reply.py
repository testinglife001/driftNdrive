from common.ai_client import generate_text
from common.content_schema import normalize_vehicle_content
from common.ai_prompts import AUTOMOTIVE_MARKETING_SYSTEM, reply_prompt


def generate_reply(message, car):
    reply = generate_text(
        prompt=reply_prompt(message, car),
        system=AUTOMOTIVE_MARKETING_SYSTEM,
        temperature=0.65,
    )
    normalized = normalize_vehicle_content(
        {"main_post": reply, "facebook_post": reply, "short_ad": reply, "raw_text": reply},
        content_type="reply_package",
        source="cars.ai_reply",
        vehicle=car,
    )
    normalized["reply"] = reply
    normalized["raw"] = {"text": reply}
    return normalized
