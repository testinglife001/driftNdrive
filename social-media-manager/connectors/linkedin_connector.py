# social_media_manager/connectors/linkedin_connector.py

import requests
from .base_connector import BaseConnector

class LinkedInConnector(BaseConnector):
    API_BASE = "https://api.linkedin.com/v2/"

    def post_content(self, content, media=[]):
        url = f"{self.API_BASE}ugcPosts"
        payload = {
            "author": f"urn:li:person:{self.access_token}",
            "lifecycleState": "PUBLISHED",
            "specificContent": {
                "com.linkedin.ugc.ShareContent": {
                    "shareCommentary": {"text": content},
                    "shareMediaCategory": "IMAGE" if media else "NONE",
                }
            },
            "visibility": {"com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC"}
        }
        headers = {"Authorization": f"Bearer {self.access_token}"}
        response = requests.post(url, json=payload, headers=headers)
        response.raise_for_status()
        return response.json()

    def upload_media(self, media_file):
        # Simplified: return URL as media ID
        return media_file

    def get_analytics(self, post_id):
        url = f"{self.API_BASE}organizationalEntityShareStatistics?q=organizationalEntity&shares={post_id}"
        headers = {"Authorization": f"Bearer {self.access_token}"}
        response = requests.get(url, headers=headers)
        response.raise_for_status()
        return response.json()