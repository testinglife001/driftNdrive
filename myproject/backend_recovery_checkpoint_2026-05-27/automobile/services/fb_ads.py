# 👉 automobile/services/fb_ads.py

import requests
from django.conf import settings


def create_video_ad(auto):
    url = f"https://graph.facebook.com/{settings.FACEBOOK_API_VERSION}/act_{settings.FB_AD_ACCOUNT_ID}/ads"

    payload = {
        "name": f"Auto Ad {auto.id}",
        "status": "PAUSED",
        "creative": {
            "title": auto.title,
            "body": auto.fb_post,
        },
        "access_token": settings.FACEBOOK_ACCESS_TOKEN
    }

    res = requests.post(url, json=payload)

    return res.json()