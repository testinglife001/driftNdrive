# social_media_manager/connectors/facebook_connector.py

import requests
from .base_connector import BaseConnector
from django.conf import settings

class FacebookConnector(BaseConnector):
    GRAPH_BASE_URL = settings.FACEBOOK_GRAPH_BASE_URL

    def post_content(self, content, media=[]):
        url = f"{self.GRAPH_BASE_URL}/{settings.FACEBOOK_PAGE_ID}/feed"
        payload = {
            "message": content,
            "access_token": self.access_token
        }
        if media:
            # For simplicity, assume media[0] is image URL
            payload["attached_media"] = [{"media_fbid": self.upload_media(media[0])}]
        response = requests.post(url, json=payload)
        response.raise_for_status()
        return response.json()

    def upload_media(self, media_file):
        url = f"{self.GRAPH_BASE_URL}/{settings.FACEBOOK_PAGE_ID}/photos"
        payload = {
            "url": media_file,
            "published": False,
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