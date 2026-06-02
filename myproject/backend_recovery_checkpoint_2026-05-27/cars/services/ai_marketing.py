# cars/services/ai_marketing.py
from openai import OpenAI
from django.conf import settings

client = OpenAI(api_key=settings.OPENAI_API_KEY)


def generate_car_marketing(car):

    prompt = f"""
Create marketing content for a car dealership.

Car:
Brand: {car.brand}
Model: {car.model_name}
Year: {car.model_year}
Price: {car.price}

Generate:
1 Facebook post
1 Instagram caption
1 TikTok caption
1 Google Ads copy
1 Marketplace listing description
"""

    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}]
    )

    return response.choices[0].message.content


