import re

from common.ai_client import generate_text
from common.content_schema import normalize_vehicle_content
from common.ai_prompts import AUTOMOTIVE_MARKETING_SYSTEM, cinematic_video_hooks_prompt


def _clean_hook_line(line: str) -> str:
    text = (line or "").strip()
    text = re.sub(r'^[\-\*\u2022]+\s*', "", text)
    text = re.sub(r'^\s*\d+\s*[\.\)]\s*', "", text)
    text = re.sub(r'^\s*[A-Za-z][A-Za-z0-9 /-]{0,30}\s*:\s*', "", text)
    text = re.sub(r'^\s*(?:hook|overlay|line)\s*[:\-]\s*', "", text, flags=re.IGNORECASE)
    text = text.strip('"').strip("'").strip()
    return text[:60].strip()


def generate_video_hooks(car):
    text = generate_text(
        prompt=cinematic_video_hooks_prompt(car),
        system=AUTOMOTIVE_MARKETING_SYSTEM,
        temperature=0.85,
    )
    hooks = []
    for line in text.splitlines():
        cleaned = _clean_hook_line(line)
        if cleaned:
            hooks.append(cleaned)
        if len(hooks) >= 5:
            break
    normalized = normalize_vehicle_content(
        {"reel_hooks": hooks, "short_video_script": "\n".join(hooks), "video_prompt": text},
        content_type="video_script_package",
        source="cars.ai_video_script",
        vehicle=car,
    )
    normalized["hooks"] = hooks
    normalized["raw"] = {"text": text}
    return normalized

