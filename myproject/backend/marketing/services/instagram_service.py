# 📁 marketing/services/instagram_service.py
import requests

GRAPH = "https://graph.facebook.com/v19.0"


class InstagramService:

    @staticmethod
    def publish_image(ig_id, image_url, caption, access_token):
        # 1. Create container
        container = requests.post(
            f"{GRAPH}/{ig_id}/media",
            data={
                "image_url": image_url,
                "caption": caption,
                "access_token": access_token
            }
        ).json()

        creation_id = container.get("id")

        # 2. Publish
        publish = requests.post(
            f"{GRAPH}/{ig_id}/media_publish",
            data={
                "creation_id": creation_id,
                "access_token": access_token
            }
        ).json()

        return publish
    