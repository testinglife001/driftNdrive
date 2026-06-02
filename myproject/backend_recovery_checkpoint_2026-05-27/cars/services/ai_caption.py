# cars/services/ai_caption.py
from openai import OpenAI
from django.conf import settings

client = OpenAI(api_key=settings.OPENAI_API_KEY)

def generate_reel_captions(car):
    prompt = f"""
You are a marketing AI. Create 3 short, catchy captions for a cinematic car reel video.

Car:
Brand: {car.brand}
Model: {car.model_name}
Year: {car.model_year}
Price: {car.price} {car.currency}

Output each caption in one line.
"""
    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}]
    )

    captions = response.choices[0].message.content.strip().split("\n")
    return captions[:3]








