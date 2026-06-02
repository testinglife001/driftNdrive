from openai import OpenAI
from django.conf import settings
import json

client = OpenAI(api_key=settings.OPENAI_API_KEY)

def generate_automobile_content(auto):
    prompt = build_prompt(auto)

    res = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.7,
    )

    data = json.loads(res.choices[0].message.content)

    auto.fb_post = data.get("facebook_post", "")
    auto.reel_caption = data.get("instagram_reel_caption", "")
    auto.story_text = data.get("story_text", "")
    auto.ad_copy = data.get("ad_copy", "")
    auto.marketplace_text = data.get("marketplace_text", "")
    auto.youtube_title = data.get("youtube_title", "")
    auto.youtube_description = data.get("youtube_description", "")
    auto.hashtags = data.get("hashtags", [])

    auto.status = "generated"
    auto.save()

    return data