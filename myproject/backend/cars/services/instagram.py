# services/instagram.py
# ✅ 3. services/instagram.py (FIXED)
# # 👉 services/instagram.py
import requests
from django.conf import settings

from .helpers import get_car_image_url



def publish_instagram_image(car):
    ig_user_id = settings.INSTAGRAM_BUSINESS_ID
    token = settings.FACEBOOK_ACCESS_TOKEN
    if not ig_user_id or not token:
        return {"error": "instagram_not_configured"}
    image_url = get_car_image_url(car)
    if not image_url:
        return {"error": "missing_main_image"}

    caption = f"{car.generated_post}\n\n{' '.join(car.hashtags)}"

    # Step 1
    container = requests.post(
        f"https://graph.facebook.com/{settings.FACEBOOK_API_VERSION}/{ig_user_id}/media",
        data={
            "image_url": image_url,
            "caption": caption,
            "access_token": token,
        },
        timeout=30,
    ).json()

    if "id" not in container:
        return container

    creation_id = container["id"]

    # Step 2
    publish = requests.post(
        f"https://graph.facebook.com/{settings.FACEBOOK_API_VERSION}/{ig_user_id}/media_publish",
        data={
            "creation_id": creation_id,
            "access_token": token,
        },
        timeout=30,
    ).json()

    return publish
