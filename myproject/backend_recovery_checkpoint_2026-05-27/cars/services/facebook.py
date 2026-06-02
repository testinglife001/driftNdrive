# services/facebook.py
# ✅ 2. services/facebook.py (FIXED)
# 👉 services/facebook.py
import requests
from django.conf import settings




def post_to_facebook(car):
    url = f"https://graph.facebook.com/{settings.FACEBOOK_API_VERSION}/{settings.FACEBOOK_PAGE_ID}/photos"

    caption = f"{car.generated_post}\n\n{' '.join(car.hashtags)}"

    res = requests.post(url, data={
        "url": car.main_image.url,
        "caption": caption,
        "access_token": settings.FACEBOOK_ACCESS_TOKEN
    })

    return res.json()
