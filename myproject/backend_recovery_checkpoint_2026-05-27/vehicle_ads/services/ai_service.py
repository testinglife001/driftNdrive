# vehicle_ads/services/ai_service.py
import json
import re

from django.conf import settings
from openai import OpenAI

from vehicle_ads.utils.logging import get_logger, log_ai_call

logger = get_logger(__name__)


_EXTRACTION_SYSTEM = """You are a vehicle data extraction specialist.
Extract structured vehicle information from the provided text.
Return ONLY a valid JSON object with no markdown and no explanation.
If a field is not found, use an empty string "" or empty array [].
"""

_EXTRACTION_USER_TEMPLATE = """Extract the following fields from this vehicle listing:

vehicle_code, model, grade, year, engine, transmission, mileage, color,
seating, auction_grade, price, contact_phone, location,
features (array of strings), services (array of strings)

Vehicle text:
{text}

Return JSON only.
"""

_CONTENT_SYSTEM = """You are an expert automotive marketing copywriter.
Generate compelling marketing content for vehicle advertisements.
Return ONLY a valid JSON object with no markdown and no explanation.
"""

_CONTENT_USER_TEMPLATE = """Create marketing content for this vehicle:

{vehicle_summary}

Generate a JSON object with exactly these keys:
- main_post: 300-400 word Facebook advertisement post
- facebook_boost_ad: 50-100 word short paid boost ad copy
- headline_options: array of exactly 5 punchy headline strings
- engagement_strategy: paragraph describing how to drive comments/shares
- video_script: 30-second promotional video script with scene descriptions
- seo_keywords: array of exactly 10 SEO keyword strings
- hashtags: array of exactly 10 hashtag strings (each starting with #)

Return JSON only.
"""


def _build_vehicle_summary(vehicle_data: dict, raw_text: str) -> str:
    lines = [
        f"Vehicle Code: {vehicle_data.get('vehicle_code', 'N/A')}",
        f"Make/Model: {vehicle_data.get('model', 'N/A')}",
        f"Grade: {vehicle_data.get('grade', 'N/A')}",
        f"Year: {vehicle_data.get('year', 'N/A')}",
        f"Engine: {vehicle_data.get('engine', 'N/A')}",
        f"Transmission: {vehicle_data.get('transmission', 'N/A')}",
        f"Mileage: {vehicle_data.get('mileage', 'N/A')}",
        f"Color: {vehicle_data.get('color', 'N/A')}",
        f"Seating: {vehicle_data.get('seating', 'N/A')}",
        f"Auction Grade: {vehicle_data.get('auction_grade', 'N/A')}",
        f"Price: {vehicle_data.get('price', 'N/A')}",
        f"Location: {vehicle_data.get('location', 'N/A')}",
        f"Phone: {vehicle_data.get('contact_phone', 'N/A')}",
        f"Features: {', '.join(vehicle_data.get('features', []))}",
        f"Services: {', '.join(vehicle_data.get('services', []))}",
        f"Raw Source Text: {raw_text}",
    ]
    return "\n".join(lines)


def _safe_json_parse(raw: str) -> dict:
    raw = raw.strip()
    raw = re.sub(r"^```(?:json)?\s*", "", raw)
    raw = re.sub(r"\s*```$", "", raw)
    return json.loads(raw)


def _openai_call(system: str, user: str, max_tokens: int = 2048) -> str:
    if not settings.OPENAI_API_KEY:
        raise ValueError("OPENAI_API_KEY is missing.")

    client = OpenAI(api_key=settings.OPENAI_API_KEY)

    response = client.chat.completions.create(
        model="gpt-4o",
        temperature=0.3,
        max_tokens=max_tokens,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
    )

    content = response.choices[0].message.content
    if not content:
        raise ValueError("OpenAI returned empty content.")

    return content


@log_ai_call("openai", "extract_vehicle_data")
def extract_vehicle_data(text: str) -> dict:
    raw = _openai_call(
        system=_EXTRACTION_SYSTEM,
        user=_EXTRACTION_USER_TEMPLATE.format(text=text),
        max_tokens=1200,
    )
    try:
        return _safe_json_parse(raw)
    except json.JSONDecodeError as exc:
        raise ValueError(f"AI returned invalid JSON during extraction: {exc}") from exc


@log_ai_call("openai", "generate_ad_content")
def generate_ad_content(vehicle_data: dict, raw_text: str) -> dict:
    summary = _build_vehicle_summary(vehicle_data, raw_text)
    raw = _openai_call(
        system=_CONTENT_SYSTEM,
        user=_CONTENT_USER_TEMPLATE.format(vehicle_summary=summary),
        max_tokens=2200,
    )
    try:
        return _safe_json_parse(raw)
    except json.JSONDecodeError as exc:
        raise ValueError(f"AI returned invalid JSON during content generation: {exc}") from exc
    