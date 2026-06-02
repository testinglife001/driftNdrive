# # 📁 marketing/services/📁 youtube_service.py
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload


class YouTubeService:

    @staticmethod
    def upload_short(video_path, title):
        youtube = build("youtube", "v3", developerKey="YOUR_KEY")

        request = youtube.videos().insert(
            part="snippet,status",
            body={
                "snippet": {
                    "title": title,
                    "description": title,
                },
                "status": {
                    "privacyStatus": "public"
                }
            },
            media_body=MediaFileUpload(video_path)
        )

        return request.execute()
