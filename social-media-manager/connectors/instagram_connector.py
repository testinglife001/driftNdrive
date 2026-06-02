# social_media_manager/connectors/instagram_connector.py

import requests
from .base_connector import BaseConnector
from django.conf import settings

class InstagramConnector(BaseConnector):
    GRAPH_BASE_URL = settings.FACEBOOK_GRAPH_BASE_URL  # Meta IG Graph API uses same base

    def post_content(self, content, media=[]):
        if not media:
            raise ValueError("Instagram requires media to post")
        media_id = self.upload_media(media[0])
        url = f"{self.GRAPH_BASE_URL}/{settings.FACEBOOK_PAGE_ID}/media_publish"
        payload = {
            "creation_id": media_id,
            "access_token": self.access_token
        }
        response = requests.post(url, data=payload)
        response.raise_for_status()
        return response.json()

    def upload_media(self, media_file):
        url = f"{self.GRAPH_BASE_URL}/{settings.FACEBOOK_PAGE_ID}/media"
        payload = {
            "image_url": media_file,
            "access_token": self.access_token
        }
        response = requests.post(url, data=payload)
        response.raise_for_status()
        return response.json().get("id")

    def get_analytics(self, post_id):
        url = f"{self.GRAPH_BASE_URL}/{post_id}/insights"
        params = {"access_token": self.access_token}
        response = requests.get(url, params=params)
        response.raise_for_status()
        return response.json()