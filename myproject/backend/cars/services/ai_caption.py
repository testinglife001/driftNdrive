import re

from common.ai_client import generate_text
from common.content_schema import normalize_vehicle_content
from common.ai_prompts import AUTOMOTIVE_MARKETING_SYSTEM, cinematic_reel_caption_prompt


def _clean_caption_line(line: str) -> str:
    text = (line or "").strip()
    text = re.sub(r'^[\-\*\u2022]+\s*', "", text)
    text = re.sub(r'^\s*\d+\s*[\.\)]\s*', "", text)
    text = re.sub(r'^\s*(?:caption|hook|line)\s*[:\-]\s*', "", text, flags=re.IGNORECASE)
    text = text.strip('"').strip("'").strip()
    text = re.sub(r"\s+", " ", text).strip()
    return text[:100].strip()


def generate_reel_captions(car):
    try:
        text = generate_text(
            prompt=cinematic_reel_caption_prompt(car),
            system=AUTOMOTIVE_MARKETING_SYSTEM,
            temperature=0.9,
        )
        captions = []
        for line in text.strip().splitlines():
            cleaned = _clean_caption_line(line)
            if cleaned:
                captions.append(cleaned)
            if len(captions) >= 3:
                break
        captions = [caption for caption in captions if caption.strip()]
    except Exception:
        text = ""
        captions = [
            _clean_caption_line(f"{car.brand} {car.name} cinematic reveal"),
            _clean_caption_line(f"{getattr(car, 'model_year', '')} premium drive"),
            _clean_caption_line("Book your test drive today"),
        ]
        captions = [caption for caption in captions if caption.strip()]
    normalized = normalize_vehicle_content(
        {"reel_hooks": captions, "reel_caption": captions[0] if captions else "", "raw_text": text},
        content_type="reel_caption_package",
        source="cars.ai_caption",
        vehicle=car,
    )
    normalized["captions"] = captions
    normalized["reel_caption"] = _clean_caption_line(normalized.get("reel_caption") or (captions[0] if captions else ""))
    normalized["raw"] = {"text": text}
    return normalized


