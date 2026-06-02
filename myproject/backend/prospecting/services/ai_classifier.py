import json
import re

from common.ai_client import generate_json


def clean_json(content):
    content = (content or "").strip()
    content = re.sub(r"^```json\s*", "", content, flags=re.IGNORECASE)
    content = re.sub(r"^```\s*", "", content)
    content = re.sub(r"\s*```$", "", content)
    return content.strip()


def classify_text(text):
    prompt = f"""
You are an automotive buyer lead qualification AI for a car importer showroom.
Classify only clear buyer intent.
Return ONLY valid JSON:
{{
  "intent": "buy" | "not_relevant",
  "vehicle_model": "",
  "budget": "",
  "confidence": 0.0,
  "summary": "",
  "reply": ""
}}

POST:
{text}
"""
    try:
        parsed = generate_json(prompt=prompt)
        if parsed.get("intent") == "buy" and not parsed.get("reply"):
            parsed["reply"] = (
                "Thanks for your interest. Could you share your preferred model and budget?"
            )
        return parsed
    except Exception:
        return {
            "intent": "not_relevant",
            "vehicle_model": "",
            "budget": "",
            "confidence": 0,
            "summary": "",
            "reply": "",
        }
