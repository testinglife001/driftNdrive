# services/ai_classifier.py
#I've updated the prompt to ensure the AI acts as a dealership representative, specifically tailored to an importer environment.
# Python
import requests
import os
import json

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

def clean_json(content):
    content = content.strip()
    if content.startswith("```"):
        content = content.split("```")[1]
        if content.startswith("json"):
            content = content[4:]
    return content.strip()

def classify_text(text):
    try:
        prompt = f"""
You are an automotive buyer lead qualification AI for a car importer showroom.

Your task:
Analyze Facebook posts and determine if the user is trying to BUY a vehicle.

ONLY classify as "buy" if the user clearly wants to purchase/search for a car.

IGNORE:
- sellers listing vehicles
- dealership ads
- promotions
- inventory showcases
- random discussions

IMPORTANT:
You MUST ALWAYS generate a helpful dealership-style reply if intent is "buy".

Reply Rules:
- friendly, short, conversational
- sales-oriented but helpful
- sound like a real representative at a car showroom
- ask a follow-up question (e.g., about preferred specs or budget)

POST:
{text}

Return ONLY valid JSON:
{{
    "intent": "buy" | "not_relevant",
    "vehicle_model": "",
    "budget": "",
    "confidence": 0.0,
    "summary": "",
    "reply": ""
}}
"""
        response = requests.post(
            "https://api.openai.com/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {OPENAI_API_KEY}",
                "Content-Type": "application/json"
            },
            json={
                "model": "gpt-4o-mini",
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.3
            },
            timeout=20
        )
        
        result = response.json()
        content = result["choices"][0]["message"]["content"]
        parsed = json.loads(clean_json(content))

        if parsed.get("intent") == "buy" and not parsed.get("reply"):
            parsed["reply"] = "Thanks for your interest! We have some excellent options arriving soon. Could you share your preferred features?"

        return parsed

    except Exception as e:
        print("AI ERROR:", e)
        return {
            "intent": "not_relevant",
            "vehicle_model": "",
            "budget": "",
            "confidence": 0,
            "summary": "",
            "reply": ""
        }








'''
# 📁 services/ai_classifier.py
import requests
import os
import json

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")


def clean_json(content):
    content = content.strip()

    if content.startswith("```"):
        content = content.split("```")[1]

        if content.startswith("json"):
            content = content[4:]

    return content.strip()


def classify_text(text):
    try:

        prompt = f"""
You are an automotive buyer lead qualification AI.

Your task:
Analyze Facebook posts and determine if user is trying to BUY a vehicle.

ONLY classify as "buy" if user clearly wants to purchase/search for a car.

IGNORE:
- sellers listing vehicles
- dealership ads
- promotions
- inventory showcases
- random discussions
- memes/posts unrelated to buying

IMPORTANT:
You MUST ALWAYS generate a helpful dealership-style reply if intent is "buy".
NEVER leave reply blank.

Reply Rules:
- friendly
- sales-oriented
- short
- conversational
- ask follow-up question
- sound like real dealership rep

POST:
{text}

Return ONLY valid JSON:

{{
    "intent": "buy or not_relevant",
    "vehicle_model": "",
    "budget": "",
    "confidence": 0.0,
    "summary": "",
    "reply": ""
}}
"""

        response = requests.post(
            "https://api.openai.com/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {OPENAI_API_KEY}",
                "Content-Type": "application/json"
            },
            json={
                "model": "gpt-4o-mini",
                "messages": [
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                "temperature": 0.3
            },
            timeout=20
        )

        result = response.json()

        content = result["choices"][0]["message"]["content"]

        cleaned = clean_json(content)

        parsed = json.loads(cleaned)

        # FALLBACK REPLY SAFETY
        if parsed.get("intent") == "buy" and not parsed.get("reply"):
            parsed["reply"] = (
                "Thanks for your interest! "
                "Could you share more details about your preferred options?"
            )

        return parsed

    except Exception as e:

        print("AI ERROR:", e)

        return {
            "intent": "not_relevant",
            "vehicle_model": "",
            "budget": "",
            "confidence": 0,
            "summary": "",
            "reply": ""
        }
'''
