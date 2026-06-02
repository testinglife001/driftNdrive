# cars/services/facebook_reels.py
import requests
from django.conf import settings


def upload_reel(video_url, caption):

    url = f"https://graph.facebook.com/v19.0/{settings.FACEBOOK_PAGE_ID}/videos"

    payload = {
        "file_url": video_url,
        "description": caption,
        "access_token": settings.FACEBOOK_ACCESS_TOKEN,
    }

    r = requests.post(url, data=payload)

    return r.json()
