# cars/services/ai_video_script.py
from openai import OpenAI
from django.conf import settings

client = OpenAI(api_key=settings.OPENAI_API_KEY)


def generate_video_hooks(car):

    prompt = f"""
Create 3 short cinematic text overlays for a car video.

Car:
{car.brand} {car.model_name}
Year {car.model_year}

Keep each line under 5 words.
"""

    r = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}]
    )

    hooks = r.choices[0].message.content.split("\n")

    return hooks[:3]

