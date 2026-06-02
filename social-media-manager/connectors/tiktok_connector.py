# social_media_manager/connectors/tiktok_connector.py

import requests
from .base_connector import BaseConnector

class TikTokConnector(BaseConnector):
    BASE_URL = "https://open.tiktokapis.com/v1/"

    def post_content(self, content, media=[]):
        url = f"{self.BASE_URL}video/publish/"
        payload = {
            "text": content,
            "video_url": media[0] if media else "",
            "access_token": self.access_token
        }
        response = requests.post(url, json=payload)
        response.raise_for_status()
        return response.json()

    def upload_media(self, media_file):
        # TikTok often requires direct video URL
        return media_file

    def get_analytics(self, post_id):
        url = f"{self.BASE_URL}video/analytics/{post_id}"
        headers = {"Authorization": f"Bearer {self.access_token}"}
        response = requests.get(url, headers=headers)
        response.raise_for_status()
        return response.json()