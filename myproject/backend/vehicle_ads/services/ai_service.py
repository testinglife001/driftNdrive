# vehicle_ads/services/ai_service.py
import json
import re

from common.ai_client import generate_text
from common.content_schema import normalize_vehicle_content
from common.ai_prompts import (
    AUTOMOTIVE_MARKETING_SYSTEM,
    vehicle_ad_content_prompt,
    vehicle_ad_extraction_prompt,
)

from vehicle_ads.utils.logging import get_logger, log_ai_call

logger = get_logger(__name__)


_EXTRACTION_SYSTEM = """You are a vehicle data extraction specialist.
Extract structured vehicle information from the provided text.
Return ONLY a valid JSON object with no markdown and no explanation.
If a field is not found, use an empty string "" or empty array [].
"""

_CONTENT_SYSTEM = """You are an expert automotive marketing copywriter.
Generate compelling marketing content for vehicle advertisements.
Return ONLY a valid JSON object with no markdown and no explanation.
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


def _clean_text(value: str) -> str:
    text = (value or "").strip()
    text = re.sub(r'^[\-\*\u2022]+\s*', "", text)
    text = re.sub(r'^\s*\d+\s*[\.\)]\s*', "", text)
    text = text.strip('"').strip("'").strip()
    text = re.sub(r"\s+", " ", text).strip()
    return text


def _one_line(text: str, limit: int = 220) -> str:
    cleaned = _clean_text(text)
    cleaned = re.split(r"(?<=[.!?])\s+", cleaned, maxsplit=1)[0].strip()
    return cleaned[:limit].strip()


def _clean_list(items) -> list[str]:
    cleaned = []
    for item in items or []:
        text = _clean_text(str(item))
        if text:
            cleaned.append(text)
    return cleaned


def _fallback_headlines(vehicle_data: dict) -> list[str]:
    model = vehicle_data.get("model", "").strip() or "This Vehicle"
    year = vehicle_data.get("year", "").strip()
    price = vehicle_data.get("price", "").strip()
    location = vehicle_data.get("location", "").strip()
    title_bits = " ".join(bit for bit in [year, model] if bit).strip() or model
    location_bits = f" in {location}" if location else ""
    price_bits = f" | {price}" if price else ""
    return [
        _clean_text(f"{title_bits} Available Now"),
        _clean_text(f"Trusted Import{location_bits}"),
        _clean_text(f"Price Update{price_bits}"),
        _clean_text("Book Your Inspection Today"),
        _clean_text("Message Us for Details"),
    ]


def _fallback_engagement_strategy(vehicle_data: dict) -> str:
    model = vehicle_data.get("model", "").strip() or "this vehicle"
    location = vehicle_data.get("location", "").strip()
    price = vehicle_data.get("price", "").strip()
    base = f"Ask a simple availability question and invite inbox inquiries for {model}."
    if location:
        base += f" Mention {location} for local relevance."
    if price:
        base += f" Reinforce {price} as the clear value point."
    return _clean_text(base)


def _fallback_package(vehicle_data: dict, raw_text: str) -> dict:
    model = vehicle_data.get("model", "").strip() or "This vehicle"
    year = vehicle_data.get("year", "").strip()
    price = vehicle_data.get("price", "").strip()
    location = vehicle_data.get("location", "").strip()
    title = " ".join(bit for bit in [year, model] if bit).strip() or model
    short_ad = _clean_text(
        f"{title} available now. Price {price or 'on request'}. "
        f"{'Located in ' + location + '. ' if location else ''}Message us for details."
    )
    normalized = normalize_vehicle_content(
        {
            "main_post": _one_line(short_ad, 220),
            "facebook_post": _one_line(short_ad, 220),
            "facebook_boost_ad": _one_line(short_ad, 160),
            "short_ad": short_ad,
            "headline_options": _fallback_headlines(vehicle_data),
            "engagement_strategy": _fallback_engagement_strategy(vehicle_data),
            "video_script": short_ad,
            "seo_keywords": [model, year, location, "Dhaka"] if location else [model, year, "Dhaka"],
            "hashtags": ["#VehicleAds", "#CarForSale", "#DhakaCars"],
            "image_prompt": f"Premium automotive banner for {title}",
            "video_prompt": f"Cinematic automotive reel for {title}",
            "vehicle_code": vehicle_data.get("vehicle_code", ""),
            "youtube_title": f"{title} in Dhaka"[:90],
            "youtube_description": short_ad,
            "short_video_script": short_ad,
        },
        content_type="vehicle_ad_package",
        source="vehicle_ads",
    )
    normalized["main_post"] = _one_line(normalized.get("main_post") or short_ad, 220)
    normalized["facebook_post"] = _one_line(normalized.get("facebook_post") or short_ad, 220)
    normalized["facebook_boost_ad"] = _one_line(normalized.get("facebook_boost_ad") or short_ad, 160)
    normalized["short_ad"] = _one_line(normalized.get("short_ad") or short_ad, 160)
    normalized["headline_options"] = _clean_list(normalized.get("headline_options") or _fallback_headlines(vehicle_data))
    normalized["engagement_strategy"] = _clean_text(normalized.get("engagement_strategy") or _fallback_engagement_strategy(vehicle_data))
    return normalized


def _ai_call(system: str, user: str, max_tokens: int = 2048) -> str:
    return generate_text(prompt=user, system=system, temperature=0.3)


@log_ai_call("rotating_ai", "extract_vehicle_data")
def extract_vehicle_data(text: str) -> dict:
    raw = _ai_call(
        system=_EXTRACTION_SYSTEM,
        user=vehicle_ad_extraction_prompt(text),
        max_tokens=1200,
    )
    try:
        return _safe_json_parse(raw)
    except json.JSONDecodeError as exc:
        raise ValueError(f"AI returned invalid JSON during extraction: {exc}") from exc


@log_ai_call("rotating_ai", "generate_ad_content")
def generate_ad_content(vehicle_data: dict, raw_text: str) -> dict:
    summary = _build_vehicle_summary(vehicle_data, raw_text)
    raw = _ai_call(
        system=f"{AUTOMOTIVE_MARKETING_SYSTEM}\n\n{_CONTENT_SYSTEM}",
        user=vehicle_ad_content_prompt(summary, raw_text),
        max_tokens=2200,
    )
    try:
        parsed = _safe_json_parse(raw)
        for key in ("main_post", "facebook_post", "facebook_boost_ad", "short_ad", "engagement_strategy", "video_script", "image_prompt", "video_prompt", "vehicle_code", "youtube_title", "youtube_description", "short_video_script"):
            if key in parsed and isinstance(parsed[key], str):
                parsed[key] = _clean_text(parsed[key])
        for key in ("headline_options", "seo_keywords", "hashtags"):
            if key in parsed and isinstance(parsed[key], list):
                parsed[key] = _clean_list(parsed[key])
        if not parsed.get("headline_options"):
            parsed["headline_options"] = _fallback_headlines(vehicle_data)
        if not parsed.get("engagement_strategy"):
            parsed["engagement_strategy"] = _fallback_engagement_strategy(vehicle_data)
        normalized = normalize_vehicle_content(parsed, content_type="vehicle_ad_package", source="vehicle_ads")
        normalized["main_post"] = _one_line(normalized.get("main_post") or parsed.get("main_post") or "", 220)
        normalized["facebook_post"] = _one_line(normalized.get("facebook_post") or parsed.get("facebook_post") or "", 220)
        normalized["facebook_boost_ad"] = _one_line(normalized.get("facebook_boost_ad") or parsed.get("facebook_boost_ad") or normalized.get("short_ad") or "", 160)
        normalized["short_ad"] = _one_line(normalized.get("short_ad") or parsed.get("short_ad") or normalized["facebook_boost_ad"] or "", 160)
        normalized["headline_options"] = _clean_list(normalized.get("headline_options") or parsed.get("headline_options") or _fallback_headlines(vehicle_data))
        normalized["engagement_strategy"] = _clean_text(normalized.get("engagement_strategy") or parsed.get("engagement_strategy") or _fallback_engagement_strategy(vehicle_data))
        return normalized
    except json.JSONDecodeError as exc:
        logger.warning("[vehicle_ads] AI returned invalid JSON during content generation: %s", exc)
        return _fallback_package(vehicle_data, raw_text)
    
