# automobile/services/ai_content.py
import json
from openai import OpenAI
from django.conf import settings
from ..models import AutomobileContent

client = OpenAI(api_key=settings.OPENAI_API_KEY)


def generate_content(auto):
    try:
        res = client.chat.completions.create(
            model="gpt-4o-mini",
            temperature=0.7,
            response_format={"type": "json_object"},
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You are a car marketing expert. "
                        "Return ONLY a JSON object with these exact keys: "
                        "facebook_post, reel_caption, youtube_title, youtube_description, hashtags. "
                        "hashtags must be a list of strings (no # symbol)."
                    )
                },
                {
                    "role": "user",
                    "content": auto.description or auto.title
                }
            ],
        )

        data = json.loads(res.choices[0].message.content)

        content = AutomobileContent.objects.create(
            automobile=auto,
            fb_post=data.get("facebook_post", ""),
            reel_caption=data.get("reel_caption", ""),
            youtube_title=data.get("youtube_title", "")[:255],
            youtube_description=data.get("youtube_description", ""),
            hashtags=data.get("hashtags", []),
        )

        auto.status = "generated"
        auto.active_content = content
        auto.save()

        print(f"Content created: {content.slug}")
        return content

    except Exception as e:
        print(f"AI CONTENT ERROR: {e}")
        return None








'''
# 👉 automobile/services/ai_content.py
import json
import re
from openai import OpenAI
from django.conf import settings
from ..models import AutomobileContent

client = OpenAI(api_key=settings.OPENAI_API_KEY)


def extract_json(text):
    match = re.search(r"\{.*\}", text, re.DOTALL)
    return match.group() if match else "{}"


def generate_content(auto):
    try:
        res = client.chat.completions.create(
            model="gpt-4o-mini",
            temperature=0.7,
            messages=[
                {
                    "role": "system",
                    "content": "Return JSON: facebook_post, reel_caption, youtube_title, youtube_description, hashtags"
                },
                {
                    "role": "user",
                    "content": auto.description or auto.title
                }
            ],
        )

        raw = res.choices[0].message.content
        data = json.loads(extract_json(raw))

        # ✅ CREATE NEW VERSION
        content = AutomobileContent.objects.create(
            automobile=auto,
            fb_post=data.get("facebook_post", ""),
            reel_caption=data.get("reel_caption", ""),
            youtube_title=data.get("youtube_title", ""),
            youtube_description=data.get("youtube_description", ""),
            hashtags=data.get("hashtags", [])
        )

        auto.status = "generated"
        auto.save()

        return content

    except Exception as e:
        print("ERROR:", e)
        return None
'''






'''
# 👉 automobile/services/ai_content.py
import json
import re
from openai import OpenAI
from django.conf import settings

client = OpenAI(api_key=settings.OPENAI_API_KEY)


def extract_json(text):
    """
    Extract JSON even if wrapped in ```json
    """
    match = re.search(r"\{.*\}", text, re.DOTALL)
    if match:
        return match.group()
    return "{}"


def generate_content(auto):
    try:
        res = client.chat.completions.create(
            model="gpt-4o-mini",
            temperature=0.7,
            messages=[
                {
                    "role": "system",
                    "content": (
                        "Return ONLY JSON with keys:\n"
                        "facebook_post, reel_caption, youtube_title, youtube_description, hashtags"
                    )
                },
                {
                    "role": "user",
                    "content": auto.description or auto.title
                },
            ],
        )

        raw = res.choices[0].message.content
        print("RAW:", raw)

        cleaned = extract_json(raw)
        print("EXTRACTED:", cleaned)

        data = json.loads(cleaned)

        # ✅ FORCE SAVE (IMPORTANT)
        auto.fb_post = data.get("facebook_post") or data.get("description") or auto.description
        auto.reel_caption = data.get("reel_caption") or auto.fb_post
        auto.youtube_title = data.get("youtube_title") or auto.title
        auto.youtube_description = data.get("youtube_description") or auto.description
        auto.hashtags = data.get("hashtags") or []

        auto.status = "generated"
        auto.save()

        print("✅ SAVED:", auto.fb_post[:50])

        return data

    except Exception as e:
        print("ERROR:", e)

        # 🔥 FALLBACK SAVE (VERY IMPORTANT)
        auto.fb_post = auto.description
        auto.reel_caption = auto.description
        auto.youtube_title = auto.title
        auto.youtube_description = auto.description
        auto.hashtags = []

        auto.status = "generated"
        auto.save()

        return {}
'''
