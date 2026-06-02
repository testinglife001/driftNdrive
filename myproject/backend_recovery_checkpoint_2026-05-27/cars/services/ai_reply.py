# cars/services/ai_reply.py
from openai import OpenAI
from django.conf import settings

client = OpenAI(api_key=settings.OPENAI_API_KEY)


def generate_reply(message, car):

    prompt = f"""
You are a helpful car dealership assistant.

Customer message:
{message}

Car:
{car.brand} {car.model_name} {car.model_year}

Write a friendly reply inviting the user to inquire.
"""

    r = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}]
    )

    return r.choices[0].message.content
