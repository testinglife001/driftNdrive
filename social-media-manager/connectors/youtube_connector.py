# social_media_manager/connectors/youtube_connector.py

from googleapiclient.discovery import build
from .base_connector import BaseConnector

class YouTubeConnector(BaseConnector):
    def __init__(self, access_token, refresh_token, client_id, client_secret):
        super().__init__(access_token)
        self.youtube = build(
            "youtube", "v3", developerKey=access_token
        )

    def post_content(self, content, media=[]):
        # For simplicity, assume media[0] is video file path
        body = {
            "snippet": {"title": content[:100], "description": content},
            "status": {"privacyStatus": "public"}
        }
        request = self.youtube.videos().insert(
            part="snippet,status",
            body=body,
            media_body=media[0]
        )
        response = request.execute()
        return response

    def upload_media(self, media_file):
        return media_file

    def get_analytics(self, post_id):
        request = self.youtube.videos().list(
            part="statistics",
            id=post_id
        )
        return request.execute()