import json
import re
from django.conf import settings

class AIContentError(Exception):
    pass

def _clean_json_text(raw: str) -> str:
    """Cleans the raw AI output to extract valid JSON."""
    raw = (raw or "").strip()
    # Remove markdown code blocks if present
    raw = re.sub(r"^```json\s*", "", raw, flags=re.IGNORECASE)
    raw = re.sub(r"^```\s*", "", raw)
    raw = re.sub(r"\s*```$", "", raw)
    return raw.strip()

def _build_prompt(car) -> str:
    """Builds a comprehensive marketing prompt for the car."""
    features_list = car.features if car.features else "Standard features for this model"
    
    return f"""
You are an expert Bangladeshi car dealership copywriter for a premium Dhaka showroom.
Your goal is to create high-converting social media and marketplace content for the following vehicle.

Vehicle Details:
- Title: {car.title}
- Brand: {car.brand}
- Model: {car.model_name}
- Year: {car.model_year}
- Registration Year: {car.registration_year or "N/A"}
- Chassis Number: {car.chassis_number}
- Engine Number: {car.engine_number or "N/A"}
- Auction Point: {car.auction_point or "N/A"}
- Grade: {car.grade or "N/A"}
- Mileage: {car.mileage} KM
- Engine: {car.engine_capacity} CC
- Fuel Type: {car.fuel_type}
- Transmission: {car.transmission}
- Color: {car.color}
- Interior: {car.interior_color}
- Seating: {car.seating_capacity or "N/A"}
- Price: {car.price} {car.currency}
- Location: {car.location}
- Key Features: {features_list}

Requirement: Return ONLY a valid JSON object with exactly these keys:
- main_post: A premium, persuasive Facebook page post targeting Dhaka's elite buyers. Include emojis and a clear CTA.
- boost_ad: A short, high-impact ad copy for paid boosts (max 80 words).
- story_copy: Concise, vertical-friendly text for Instagram/Facebook stories.
- reel_caption: Engaging, short caption for a video reel with a strong hook and CTA.
- marketplace_copy: Structured, professional description suitable for Facebook Marketplace or websites.
- hashtags: An array of exactly 10 relevant hashtags including #DhakaWheels #CarSalesBD.

Rules:
- NO markdown formatting.
- NO conversational filler.
- ONLY the JSON object.
- Use a professional yet exciting tone.
""".strip()

def _generate_with_gemini(prompt: str) -> dict:
    """Generates content using Google Gemini."""
    if not settings.GEMINI_API_KEY:
        raise AIContentError("GEMINI_API_KEY is missing in settings.")

    try:
        from google import genai
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        response = client.models.generate_content(
            model="gemini-2.0-flash",
            contents=prompt,
        )
        raw_text = getattr(response, "text", "")
        cleaned_text = _clean_json_text(raw_text)
        return json.loads(cleaned_text)
    except Exception as exc:
        raise AIContentError(f"Gemini generation failed: {exc}") from exc

def _generate_with_openai(prompt: str) -> dict:
    if not settings.OPENAI_API_KEY:
        raise AIContentError("OPENAI_API_KEY is missing in settings.")

    try:
        from openai import OpenAI
        client = OpenAI(api_key=settings.OPENAI_API_KEY)

        response = client.chat.completions.create(
            model="gpt-4o-mini",
            temperature=0.7,
            messages=[
                {"role": "system", "content": "You must return ONLY valid JSON."},
                {"role": "user", "content": prompt}
            ],
        )

        raw = response.choices[0].message.content
        print("RAW AI:", raw)  # 🔥 DEBUG

        data = json.loads(raw)

        # 🔥 HARD CHECK
        if not data or "main_post" not in data:
            raise ValueError("AI returned empty or invalid data")

        return data

    except Exception as exc:
        print("OPENAI ERROR:", exc)
        raise AIContentError(f"OpenAI generation failed: {exc}")
    

def generate_car_marketing_content(car) -> dict:
    """Main entry point to generate marketing content using the configured AI provider."""
    provider = getattr(settings, "AI_PROVIDER", "openai").lower().strip()
    prompt = _build_prompt(car)

    if provider == "gemini":
        data = _generate_with_gemini(prompt)
    elif provider == "openai":
        data = _generate_with_openai(prompt)
    else:
        raise AIContentError(f"Unsupported AI_PROVIDER: {provider}")

    # Ensure all required keys exist in the response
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
    
    data = _generate_with_openai(prompt)
    print("AI RESPONSE:", data)        
    return data
