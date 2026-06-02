# services/instagram.py
# ✅ 3. services/instagram.py (FIXED)
# # 👉 services/instagram.py
import requests
from django.conf import settings



def publish_instagram_image(car):
    ig_user_id = settings.INSTAGRAM_BUSINESS_ID
    token = settings.FACEBOOK_ACCESS_TOKEN

    caption = f"{car.generated_post}\n\n{' '.join(car.hashtags)}"

    # Step 1
    container = requests.post(
        f"https://graph.facebook.com/{settings.FACEBOOK_API_VERSION}/{ig_user_id}/media",
        data={
            "image_url": car.main_image.url,
            "caption": caption,
            "access_token": token,
        }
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
        }
    ).json()

    return publish