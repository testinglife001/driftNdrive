# services/facebook.py
# ✅ 2. services/facebook.py (FIXED)
# 👉 services/facebook.py
import requests
from django.conf import settings

from .helpers import get_car_image_url




def post_to_facebook(car):
    if not settings.FACEBOOK_PAGE_ID or not settings.FACEBOOK_ACCESS_TOKEN:
        return {"error": "facebook_not_configured"}
    image_url = get_car_image_url(car)
    if not image_url:
        return {"error": "missing_main_image"}

    url = f"https://graph.facebook.com/{settings.FACEBOOK_API_VERSION}/{settings.FACEBOOK_PAGE_ID}/photos"

    caption = f"{car.generated_post}\n\n{' '.join(car.hashtags)}"

    res = requests.post(
        url,
        data={
            "url": image_url,
            "caption": caption,
            "access_token": settings.FACEBOOK_ACCESS_TOKEN,
        },
        timeout=30,
    )

    return res.json()
