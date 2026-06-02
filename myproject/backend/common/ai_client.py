import json
import re
import threading
from typing import Any

import requests
from django.conf import settings


class AIClientError(Exception):
    pass


_rotation_lock = threading.Lock()
_rotation_index = 0


def _strip_code_fences(text: str) -> str:
    text = (text or "").strip()
    text = re.sub(r"^```json\s*", "", text, flags=re.IGNORECASE)
    text = re.sub(r"^```\s*", "", text)
    text = re.sub(r"\s*```$", "", text)
    return text.strip()


def _dedupe(values: list[str]) -> list[str]:
    return list(dict.fromkeys([v.strip() for v in values if (v or "").strip()]))


def _next_start(total: int) -> int:
    global _rotation_index
    if total <= 0:
        return 0
    with _rotation_lock:
        start = _rotation_index % total
        _rotation_index += 1
        return start


def _rotated(values: list[dict]) -> list[dict]:
    if not values:
        return []
    start = _next_start(len(values))
    return values[start:] + values[:start]


def _gemini_keys() -> list[str]:
    keys = []
    single_key = (getattr(settings, "GEMINI_API_KEY", "") or "").strip()
    if single_key:
        keys.append(single_key)
    keys.extend(list(getattr(settings, "GEMINI_API_KEYS", []) or []))
    return _dedupe(keys)


def _openrouter_keys() -> list[str]:
    keys = []
    single_key = (getattr(settings, "OPENROUTER_API_KEY", "") or "").strip()
    if single_key:
        keys.append(single_key)
    keys.extend(list(getattr(settings, "OPENROUTER_API_KEYS", []) or []))
    return _dedupe(keys)


def _groq_keys() -> list[str]:
    keys = []
    single_key = (getattr(settings, "GROQ_API_KEY", "") or "").strip()
    if single_key:
        keys.append(single_key)
    keys.extend(list(getattr(settings, "GROQ_API_KEYS", []) or []))
    return _dedupe(keys)


def get_rotated_gemini_keys() -> list[str]:
    return [item["api_key"] for item in _rotated([{"api_key": key} for key in _gemini_keys()])]


def _provider_candidates() -> list[dict]:
    provider = getattr(settings, "AI_PROVIDER", "gemini").strip().lower()
    fallback = list(getattr(settings, "AI_FALLBACK_PROVIDERS", []) or [])
    priority = {
        "openrouter": ["openrouter", "groq", "gemini"],
        "groq": ["groq", "openrouter", "gemini"],
        "gemini": ["openrouter", "groq", "gemini"],
    }.get(provider, [provider])
    provider_order = _dedupe(priority + [p for p in fallback if p not in priority])

    candidates = []
    for current in provider_order:
        if current == "gemini":
            model = (getattr(settings, "GEMINI_MODEL", "") or "gemini-2.0-flash").strip()
            for api_key in _gemini_keys():
                candidates.append({"provider": "gemini", "model": model, "api_key": api_key})
        elif current == "openrouter":
            models = list(getattr(settings, "OPENROUTER_MODELS", []) or [])
            if not models:
                models = ["google/gemini-2.0-flash-001", "meta-llama/llama-3-8b-instruct:free"]
            keys = _openrouter_keys()
            for api_key in keys:
                for model in models:
                    candidates.append({"provider": "openrouter", "model": model, "api_key": api_key})
        elif current == "groq":
            models = list(getattr(settings, "GROQ_MODELS", []) or [])
            if not models:
                models = ["llama3-8b-8192", "mixtral-8x7b-32768"]
            keys = _groq_keys()
            for api_key in keys:
                for model in models:
                    candidates.append({"provider": "groq", "model": model, "api_key": api_key})
        elif current == "local":
            candidates.append({"provider": "local", "model": "", "api_key": ""})
        else:
            candidates.append({"provider": current, "model": "", "api_key": ""})

    if getattr(settings, "AI_LOCAL_FALLBACK", True) and not any(c.get("provider") == "local" for c in candidates):
        candidates.append({"provider": "local", "model": "", "api_key": ""})
    return candidates


def generate_text_with_metadata(prompt: str, system: str = "", temperature: float = 0.7) -> dict[str, Any]:
    full_prompt = f"{system}\n\n{prompt}".strip() if system else prompt
    last_exc: Exception | None = None
    candidates = _rotated(_provider_candidates())

    for candidate in candidates:
        current = candidate["provider"]
        try:
            if current == "gemini":
                text = _generate_with_gemini(full_prompt, candidate["api_key"], candidate["model"])
                return {"text": text, "provider": "gemini", "model": candidate["model"]}
            if current == "openrouter":
                text = _generate_with_openrouter(full_prompt, temperature, candidate["api_key"], candidate["model"])
                return {"text": text, "provider": "openrouter", "model": candidate["model"]}
            if current == "groq":
                text = _generate_with_groq(full_prompt, temperature, candidate["api_key"], candidate["model"])
                return {"text": text, "provider": "groq", "model": candidate["model"]}
            if current == "local":
                return {"text": _generate_with_local(full_prompt), "provider": "local", "model": "fallback"}
            last_exc = AIClientError(f"Unsupported provider in chain: {current}")
        except Exception as exc:
            last_exc = exc
            continue

    tried = [f"{c.get('provider')}:{c.get('model')}" for c in candidates]
    return {
        "text": _generate_with_local(full_prompt, tried=tried, last_exc=last_exc),
        "provider": "local",
        "model": "fallback",
        "fallback_from": tried,
        "last_error": str(last_exc) if last_exc else "",
    }


def generate_text(prompt: str, system: str = "", temperature: float = 0.7) -> str:
    return generate_text_with_metadata(prompt=prompt, system=system, temperature=temperature)["text"]


def _generate_with_gemini(full_prompt: str, api_key: str, model_name: str) -> str:
    if not api_key:
        raise AIClientError("Gemini key is missing.")
    try:
        from google import genai

        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=model_name or "gemini-2.0-flash",
            contents=full_prompt,
        )
        text = (getattr(response, "text", "") or "").strip()
        if text:
            return text
        raise AIClientError("Gemini returned empty text.")
    except Exception as exc:
        raise AIClientError(f"Gemini {model_name} failed: {exc}") from exc


def _generate_with_openrouter(full_prompt: str, temperature: float, api_key: str, model: str) -> str:
    if not api_key:
        raise AIClientError("OPENROUTER_API_KEY is missing.")
    if not model:
        raise AIClientError("OpenRouter model is missing.")

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    resp = requests.post(
        "https://openrouter.ai/api/v1/chat/completions",
        headers=headers,
        json={
            "model": model,
            "messages": [{"role": "user", "content": full_prompt}],
            "temperature": temperature,
        },
        timeout=40,
    )
    data = resp.json()
    if resp.status_code >= 400:
        raise AIClientError(f"OpenRouter {model} error: {data}")
    text = (((data.get("choices") or [{}])[0].get("message") or {}).get("content") or "").strip()
    if text:
        return text
    raise AIClientError(f"OpenRouter {model} returned empty text.")


def _generate_with_groq(full_prompt: str, temperature: float, api_key: str, model: str) -> str:
    if not api_key:
        raise AIClientError("GROQ_API_KEY is missing.")
    if not model:
        raise AIClientError("Groq model is missing.")

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    resp = requests.post(
        "https://api.groq.com/openai/v1/chat/completions",
        headers=headers,
        json={
            "model": model,
            "messages": [{"role": "user", "content": full_prompt}],
            "temperature": temperature,
        },
        timeout=40,
    )
    data = resp.json()
    if resp.status_code >= 400:
        raise AIClientError(f"Groq {model} error: {data}")
    text = (((data.get("choices") or [{}])[0].get("message") or {}).get("content") or "").strip()
    if text:
        return text
    raise AIClientError(f"Groq {model} returned empty text.")


def _infer_local_topic(full_prompt: str) -> str:
    lowered = full_prompt.lower()
    if "classify only clear buyer intent" in lowered or (
        "vehicle_model" in lowered and "confidence" in lowered and "reply" in lowered and "not_relevant" in lowered
    ):
        return "lead"
    if any(token in lowered for token in ["vehicle_code", "extract vehicle listing data", "extraction specialist"]):
        return "vehicle_ads_extraction"
    if any(token in lowered for token in ["facebook_boost_ad", "headline_options", "engagement_strategy", "seo_keywords"]):
        return "vehicle_ads_content"
    if any(token in lowered for token in ["story_copy", "reel_caption", "marketplace_copy", "boost_ad", "main_post"]):
        return "marketing"
    if any(token in lowered for token in ["youtube_title", "youtube_description", "short_video_script"]):
        return "youtube"
    if any(token in lowered for token in ["image prompt", "video prompt", "cinematic", "reel", "banner"]):
        return "media"
    return "general"


def _generate_with_local(full_prompt: str, tried: list[str] | None = None, last_exc: Exception | None = None) -> str:
    topic = _infer_local_topic(full_prompt)
    tried_text = f" (tried: {', '.join(tried)})" if tried else ""
    def _extract(patterns: list[str], text: str) -> str:
        for pattern in patterns:
            match = re.search(pattern, text, flags=re.IGNORECASE | re.MULTILINE)
            if match:
                return (match.group(1) or "").strip()
        return ""

    def _list_from(value: str) -> list[str]:
        if not value:
            return []
        parts = re.split(r"[,;/|]\s*", value)
        return [part.strip() for part in parts if part.strip()]

    if topic == "lead":
        return (
            '{"intent":"buy","vehicle_model":"","budget":"","confidence":0.72,'
            '"summary":"Local fallback lead qualification response generated when cloud AI providers are unavailable.",'
            '"reply":"Thanks for your interest. Share the model, budget, and timeline so we can match the best vehicle."}'
        )
    if topic == "vehicle_ads_extraction":
        raw_vehicle = full_prompt.split("Raw source text:", 1)[-1] if "Raw source text:" in full_prompt else full_prompt
        model = _extract([r"^(?:Model|Make/Model)\s*:\s*(.+)$"], raw_vehicle) or _extract([r"Make/Model\s*:\s*(.+)$"], raw_vehicle)
        year = _extract([r"^Year\s*:\s*(.+)$"], raw_vehicle)
        engine = _extract([r"^Engine\s*:\s*(.+)$"], raw_vehicle)
        transmission = _extract([r"^Transmission\s*:\s*(.+)$"], raw_vehicle)
        mileage = _extract([r"^Mileage\s*:\s*(.+)$"], raw_vehicle)
        color = _extract([r"^Color\s*:\s*(.+)$"], raw_vehicle)
        seating = _extract([r"^Seating\s*:\s*(.+)$"], raw_vehicle)
        auction_grade = _extract([r"^Auction Grade\s*:\s*(.+)$"], raw_vehicle)
        price = _extract([r"^Price\s*:\s*(.+)$"], raw_vehicle)
        location = _extract([r"^Location\s*:\s*(.+)$"], raw_vehicle)
        vehicle_code = _extract([r"^Vehicle Code\s*:\s*(.+)$"], raw_vehicle)
        features = _list_from(_extract([r"^Features\s*:\s*(.+)$"], raw_vehicle))
        services = _list_from(_extract([r"^Services\s*:\s*(.+)$"], raw_vehicle))
        return (
            json.dumps(
                {
                    "vehicle_code": vehicle_code,
                    "model": model,
                    "grade": "",
                    "year": year,
                    "engine": engine,
                    "transmission": transmission,
                    "mileage": mileage,
                    "color": color,
                    "seating": seating,
                    "auction_grade": auction_grade,
                    "price": price,
                    "location": location,
                    "contact_phone": "",
                    "features": features,
                    "services": services,
                }
            )
        )
    if topic == "vehicle_ads_content":
        raw_vehicle = full_prompt.split("Vehicle summary:", 1)[-1] if "Vehicle summary:" in full_prompt else full_prompt
        model = _extract([r"Make/Model\s*:\s*(.+)$", r"Model\s*:\s*(.+)$"], raw_vehicle)
        year = _extract([r"Year\s*:\s*(.+)$"], raw_vehicle)
        engine = _extract([r"Engine\s*:\s*(.+)$"], raw_vehicle)
        transmission = _extract([r"Transmission\s*:\s*(.+)$"], raw_vehicle)
        mileage = _extract([r"Mileage\s*:\s*(.+)$"], raw_vehicle)
        color = _extract([r"Color\s*:\s*(.+)$"], raw_vehicle)
        seating = _extract([r"Seating\s*:\s*(.+)$"], raw_vehicle)
        auction_grade = _extract([r"Auction Grade\s*:\s*(.+)$"], raw_vehicle)
        price = _extract([r"Price\s*:\s*(.+)$"], raw_vehicle)
        location = _extract([r"Location\s*:\s*(.+)$"], raw_vehicle)
        vehicle_code = _extract([r"Vehicle Code\s*:\s*(.+)$"], raw_vehicle)
        features = _list_from(_extract([r"Features\s*:\s*(.+)$"], raw_vehicle))
        title_bits = [part for part in [year, model] if part]
        title = " ".join(title_bits).strip() or "Premium Vehicle"
        main_post = (
            f"{title} available now.\n\n"
            f"Price: {price or 'Contact for details'}\n"
            f"Location: {location or 'Dhaka'}\n"
            f"Engine: {engine or 'N/A'}\n"
            f"Transmission: {transmission or 'N/A'}\n"
            f"Mileage: {mileage or 'N/A'}\n"
            f"Color: {color or 'N/A'}\n"
            f"Seating: {seating or 'N/A'}\n"
            f"Auction Grade: {auction_grade or 'N/A'}\n\n"
            f"Features: {', '.join(features) if features else 'Verified inspection and clean presentation'}\n\n"
            "Inbox now for complete details, inspection booking, and availability."
        )
        return (
            json.dumps(
                {
                    "main_post": main_post,
                    "facebook_post": main_post,
                    "facebook_boost_ad": (
                        f"{title} is available in {location or 'Dhaka'}. "
                        f"Inbox now for pricing, inspection, and booking details."
                    ),
                    "short_ad": (
                        f"{title} available in {location or 'Dhaka'}. "
                        f"Price: {price or 'Contact for details'}. Inbox now."
                    ),
                    "headline_options": [
                        f"{title} Available Now",
                        "Book Your Inspection Today",
                        "Limited Inventory Update",
                        "Direct Import Highlight",
                        "Dhaka Showroom Special",
                    ],
                    "engagement_strategy": "Invite comments with a simple question and encourage direct inbox inquiries for pricing and availability.",
                    "story_lines": [
                        f"{title}",
                        f"Price: {price or 'Contact for details'}",
                        f"Location: {location or 'Dhaka'}",
                        "Inbox now for details",
                    ],
                    "video_script": "Open with the exterior, move to cabin and features, show price and location, end with a clear CTA.",
                    "seo_keywords": [
                        "used car dhaka",
                        "japanese car import",
                        "vehicle for sale",
                        "car dealership bangladesh",
                    ],
                    "hashtags": ["#CarForSale", "#AutoDeal", "#VehicleListing", "#DhakaCars"],
                    "vehicle_code": vehicle_code,
                    "youtube_title": f"{title} | Available in {location or 'Dhaka'}"[:90],
                    "youtube_description": main_post,
                    "short_video_script": "Open with the exterior, show the interior and key specs, end with CTA.",
                    "image_prompt": f"Premium automotive poster for {title} in {location or 'Dhaka'} with realistic showroom lighting.",
                    "banner_prompt": f"Square premium banner for {title} with clean dealership styling and CTA.",
                    "product_image_prompt": f"Catalog-style product image of {title}, realistic lighting, white studio background.",
                    "video_prompt": f"Cinematic 9:16 video for {title}, smooth reveal, spec highlights, realistic dealership style.",
                    "cinematic_video_prompt": f"High-end cinematic automotive video for {title} with moody lighting and premium showroom look.",
                    "product_video_prompt": f"Product showcase video for {title} with rotating hero angles and spec overlays.",
                }
            )
        )
    if topic == "youtube":
        return (
            '{"youtube_title":"Automotive Showcase","youtube_description":"High-quality vehicle overview with features, specs, and inquiry CTA.",'
            '"short_video_script":"Open with exterior shots, move to cabin and key specs, end with a clear call to message for availability.",'
            '"hashtags":["CarForSale","AutoDeal","VehicleListing"]}'
        )
    if topic == "media":
        return (
            '{"title":"Premium Automotive Visual","prompt":"Create a high-end, clean automotive marketing visual with bold typography, premium lighting, and clear CTA.","style":"cinematic","hashtags":["CarForSale","AutoDeal","VehicleListing"]}'
        )
    if topic == "marketing":
        default_main = "Premium automotive inventory update. Contact us for price, availability, and booking details."
        return (
            json.dumps(
                {
                    "main_post": default_main,
                    "facebook_post": default_main,
                    "boost_ad": "Limited inventory highlight. Inbox now for pricing and inspection details.",
                    "short_ad": "Limited inventory highlight. Inbox now for pricing and inspection details.",
                    "story_copy": "New vehicle highlight. Swipe, tap, or inbox for details.",
                    "story_lines": ["New vehicle highlight", "Swipe for details", "Inbox now"],
                    "reel_caption": "Fresh automotive spotlight. Message us to learn more.",
                    "reel_hooks": ["Fresh automotive spotlight", "Message us to learn more"],
                    "marketplace_copy": "Well-presented vehicle available now. Contact us for complete details.",
                    "youtube_title": "Automotive Spotlight",
                    "youtube_description": default_main,
                    "short_video_script": "Show the exterior, show the interior, show the price, end with CTA.",
                    "image_prompt": "Premium automotive poster with clean dealership design and realistic vehicle details.",
                    "banner_prompt": "Square banner with bold headline, vehicle hero shot, and clear CTA.",
                    "product_image_prompt": "Clean product catalog image with studio lighting and realistic finish.",
                    "video_prompt": "Cinematic social media vehicle video with smooth transitions and premium tone.",
                    "cinematic_video_prompt": "Premium cinematic car video with realistic motion and polished lighting.",
                    "product_video_prompt": "Product showcase video with rotating hero angles and spec callouts.",
                    "hashtags": ["CarForSale", "AutoDeal", "VehicleListing"],
                }
            )
        )
    return f"Premium automotive content generated locally{tried_text}. Contact us for details, price, and availability."


def generate_json(prompt: str, system: str = "", temperature: float = 0.4) -> dict[str, Any]:
    generation = generate_text_with_metadata(prompt=prompt, system=system, temperature=temperature)
    text = generation["text"]
    cleaned = _strip_code_fences(text)
    match = re.search(r"\{[\s\S]*\}", cleaned)
    payload = match.group(0) if match else cleaned
    try:
        data = json.loads(payload)
        if isinstance(data, dict):
            data["_ai_generation"] = {
                "provider": generation.get("provider", "unknown"),
                "model": generation.get("model", "unknown"),
                "fallback_from": generation.get("fallback_from", []),
                "last_error": generation.get("last_error", ""),
            }
        return data
    except Exception as exc:
        local_payload = _generate_with_local(f"{system}\n\n{prompt}".strip())
        try:
            data = json.loads(local_payload)
            if isinstance(data, dict):
                data["_ai_generation"] = {
                    "provider": "local",
                    "model": "fallback",
                    "fallback_from": [
                        f"{generation.get('provider', 'unknown')}:{generation.get('model', 'unknown')}"
                    ],
                    "last_error": str(exc),
                }
            return data
        except Exception:
            raise AIClientError(f"Invalid JSON from model: {exc}. Raw: {text[:500]}") from exc


class _Msg:
    def __init__(self, content: str):
        self.content = content


class _Choice:
    def __init__(self, content: str):
        self.message = _Msg(content)


class _Resp:
    def __init__(self, content: str):
        self.choices = [_Choice(content)]


class GeminiCompatClient:
    def __init__(self):
        self.chat = _ChatCompat()


class _CompletionsCompat:
    @staticmethod
    def create(model=None, temperature=0.7, max_tokens=None, messages=None, **kwargs):
        messages = messages or []
        system_parts = [m.get("content", "") for m in messages if m.get("role") == "system"]
        user_parts = [m.get("content", "") for m in messages if m.get("role") == "user"]
        content = generate_text(
            prompt="\n\n".join(user_parts),
            system="\n\n".join(system_parts),
            temperature=temperature,
        )
        return _Resp(content)


class _ChatCompat:
    def __init__(self):
        self.completions = _CompletionsCompat()
