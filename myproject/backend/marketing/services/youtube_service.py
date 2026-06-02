# # 📁 marketing/services/📁 youtube_service.py
import os
import logging
from django.conf import settings
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

logger = logging.getLogger(__name__)

class YouTubeService:
    @staticmethod
    def get_clients():
        """
        Builds a list of YouTube clients for all available tokens in the backend directory.
        Looks for token*.json files.
        """
        clients = []
        backend_dir = settings.BASE_DIR
        
        # Find all token*.json files
        token_files = [f for f in os.listdir(backend_dir) if f.startswith("token") and f.endswith(".json")]
        
        if not token_files:
            logger.warning("No YouTube token files found (token*.json).")
            return []

        for t_file in token_files:
            try:
                path = backend_dir / t_file
                creds = Credentials.from_authorized_user_file(path)
                client = build("youtube", "v3", credentials=creds)
                clients.append({"client": client, "file": t_file})
            except Exception as e:
                logger.error(f"Failed to load YouTube credentials from {t_file}: {e}")
        
        return clients

    @staticmethod
    def upload_short(video_path, title, description=""):
        """
        Uploads a video as a YouTube Short to ALL configured channels.
        """
        clients = YouTubeService.get_clients()
        if not clients:
            return {"error": "No YouTube channels configured"}

        results = []
        body = {
            "snippet": {
                "title": title[:100],
                "description": f"{description}\n\n#Shorts",
                "categoryId": "22"  # People & Blogs
            },
            "status": {
                "privacyStatus": "public",
                "selfDeclaredMadeForKids": False,
            }
        }

        for item in clients:
            youtube = item["client"]
            t_file = item["file"]
            try:
                media = MediaFileUpload(
                    video_path, 
                    mimetype="video/mp4", 
                    resumable=True
                )
                
                request = youtube.videos().insert(
                    part="snippet,status",
                    body=body,
                    media_body=media
                )
                
                response = request.execute()
                logger.info(f"YouTube upload successful for {t_file}: {response.get('id')}")
                results.append({"file": t_file, "id": response.get("id")})
            except Exception as e:
                logger.error(f"YouTube upload failed for {t_file}: {e}")
                results.append({"file": t_file, "error": str(e)})

        return results
