# cars/services/ai_image_selector.py
from openai import OpenAI
from django.conf import settings

client = OpenAI(api_key=settings.OPENAI_API_KEY)


def choose_best_images(image_urls):

    prompt = f"""
You are a video editor selecting the best photos for a car reel.

Choose the best 6 images from this list:
{image_urls}

Return only the selected URLs.
"""

    r = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}]
    )

    urls = r.choices[0].message.content.split()

    return urls[:6]


