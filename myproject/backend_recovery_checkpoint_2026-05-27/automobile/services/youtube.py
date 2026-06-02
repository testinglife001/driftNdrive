# automobile/services/youtube.py
import os
import json
import tempfile
import requests
from django.conf import settings


def _get_youtube_credentials():
    from google.oauth2.credentials import Credentials
    from google.auth.transport.requests import Request
    from datetime import datetime
    import json

    creds_data = settings.YOUTUBE_CREDENTIALS

    # If already a Credentials object, just use it directly
    if isinstance(creds_data, Credentials):
        if creds_data.expired and creds_data.refresh_token:
            print("YT: Refreshing expired token...")
            creds_data.refresh(Request())
        return creds_data

    # If it's a file path string, load it
    if isinstance(creds_data, str) and os.path.exists(creds_data):
        with open(creds_data, "r") as f:
            creds_data = json.load(f)

    # Build from dict
    expiry = None
    if creds_data.get("expiry"):
        try:
            expiry = datetime.fromisoformat(
                creds_data["expiry"].replace("Z", "+00:00")
            )
        except Exception:
            expiry = None

    credentials = Credentials(
        token=creds_data.get("token"),
        refresh_token=creds_data.get("refresh_token"),
        token_uri=creds_data.get("token_uri", "https://oauth2.googleapis.com/token"),
        client_id=creds_data.get("client_id"),
        client_secret=creds_data.get("client_secret"),
        scopes=creds_data.get("scopes", ["https://www.googleapis.com/auth/youtube.upload"]),
        universe_domain=creds_data.get("universe_domain", "googleapis.com"),
    )
    credentials.expiry = expiry

    if credentials.expired and credentials.refresh_token:
        print("YT: Refreshing expired token...")
        credentials.refresh(Request())

        # Save refreshed token back
        if isinstance(settings.YOUTUBE_CREDENTIALS, str):
            updated = {
                "token": credentials.token,
                "refresh_token": credentials.refresh_token,
                "token_uri": credentials.token_uri,
                "client_id": credentials.client_id,
                "client_secret": credentials.client_secret,
                "scopes": list(credentials.scopes),
                "universe_domain": "googleapis.com",
                "account": "",
                "expiry": credentials.expiry.isoformat() if credentials.expiry else None,
            }
            with open(settings.YOUTUBE_CREDENTIALS, "w") as f:
                json.dump(updated, f, indent=2)

    return credentials


def upload_youtube(content):
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload

    video = content.automobile.video

    if not video:
        print("YT ERROR: No video on automobile")
        return {"error": "no_video"}

    video_path = None
    cleanup_path = None

    if hasattr(video, "path") and video.path and os.path.exists(video.path):
        video_path = video.path
    else:
        video_url = None
        if hasattr(video, "url"):
            video_url = video.url
        elif isinstance(video, str):
            video_url = video

        if video_url:
            try:
                os.makedirs(settings.MEDIA_ROOT, exist_ok=True)
                with tempfile.NamedTemporaryFile(
                    delete=False,
                    suffix=".mp4",
                    dir=settings.MEDIA_ROOT
                ) as tmp:
                    print(f"YT: Downloading video from {video_url[:80]}")
                    r = requests.get(video_url, timeout=60, stream=True)
                    r.raise_for_status()
                    for chunk in r.iter_content(chunk_size=8192):
                        tmp.write(chunk)
                    video_path = tmp.name
                    cleanup_path = tmp.name
                    print(f"YT: Video downloaded to {video_path}")
            except Exception as e:
                print(f"YT DOWNLOAD ERROR: {e}")
                return {"error": "download_failed", "detail": str(e)}

    if not video_path or not os.path.exists(video_path):
        print("YT ERROR: No valid video file path")
        return {"error": "no_video_file"}

    try:
        credentials = _get_youtube_credentials()
        youtube = build("youtube", "v3", credentials=credentials)

        title = (content.youtube_title or content.automobile.title)[:100]
        description = content.youtube_description or ""
        tags = content.hashtags if isinstance(content.hashtags, list) else []

        request = youtube.videos().insert(
            part="snippet,status",
            body={
                "snippet": {
                    "title": title,
                    "description": description,
                    "tags": tags,
                    "categoryId": "2",
                },
                "status": {
                    "privacyStatus": "public",
                    "selfDeclaredMadeForKids": False,
                },
            },
            media_body=MediaFileUpload(video_path, mimetype="video/mp4", resumable=True),
        )

        print("YT: Uploading video...")
        response = request.execute()
        print(f"YT response: {response}")

    finally:
        if cleanup_path and os.path.exists(cleanup_path):
            try:
                os.remove(cleanup_path)
            except OSError:
                pass

    video_id = response.get("id", "")
    video_url_out = f"https://www.youtube.com/watch?v={video_id}" if video_id else ""

    return {
        "id": video_id,
        "url": video_url_out,
    }







'''
# 👉 automobile/services/youtube.py
import os
import tempfile
import requests
from django.conf import settings


def upload_youtube(content):
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload

    video = content.automobile.video

    if not video:
        return {"error": "no_video"}

    video_path = None
    cleanup_path = None

    if hasattr(video, "path") and video.path and os.path.exists(video.path):
        video_path = video.path
    else:
        video_url = None
        if hasattr(video, "url"):
            video_url = video.url
        elif isinstance(video, str):
            video_url = video

        if video_url:
            try:
                os.makedirs(settings.MEDIA_ROOT, exist_ok=True)
                with tempfile.NamedTemporaryFile(
                    delete=False,
                    suffix=".mp4",
                    dir=settings.MEDIA_ROOT
                ) as tmp:
                    r = requests.get(video_url, timeout=30)
                    r.raise_for_status()
                    tmp.write(r.content)
                    video_path = tmp.name
                    cleanup_path = tmp.name
            except Exception as e:
                print("YOUTUBE DOWNLOAD ERROR:", e)
                return {"error": "download_failed"}

    if not video_path or not os.path.exists(video_path):
        return {"error": "no_video_file"}

    youtube = build("youtube", "v3", credentials=settings.YOUTUBE_CREDENTIALS)

    try:
        request = youtube.videos().insert(
            part="snippet,status",
            body={
                "snippet": {
                    "title": content.youtube_title,
                    "description": content.youtube_description,
                    "tags": content.hashtags,
                    "categoryId": "2",
                },
                "status": {"privacyStatus": "public"},
            },
            media_body=MediaFileUpload(video_path, resumable=True),
        )

        response = request.execute()
    finally:
        if cleanup_path and os.path.exists(cleanup_path):
            try:
                os.remove(cleanup_path)
            except OSError:
                pass

    video_id = response.get("id")

    if video_id:
        content.yt_video_id = video_id
        content.yt_video_url = f"https://www.youtube.com/watch?v={video_id}"
        content.save()

    return response
'''






'''
# 👉 automobile/services/youtube.py
import os
from django.conf import settings


import os
from django.conf import settings


def upload_youtube(auto):
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload

    # ✅ USE LOCAL FILE PATH
    video_path = auto.slideshow_video_url

    print("VIDEO PATH:", video_path)

    # 🚨 CHECK FILE EXISTS
    if not video_path or not os.path.exists(video_path):
        print("❌ Video file not found")
        return {"error": "no_video"}

    youtube = build("youtube", "v3", credentials=settings.YOUTUBE_CREDENTIALS)

    request = youtube.videos().insert(
        part="snippet,status",
        body={
            "snippet": {
                "title": auto.youtube_title or auto.title,
                "description": auto.youtube_description,
                "tags": auto.hashtags if isinstance(auto.hashtags, list) else [],
                "categoryId": "2",
            },
            "status": {
                "privacyStatus": "public",
                "selfDeclaredMadeForKids": False
            },
        },
        media_body=MediaFileUpload(video_path, resumable=True),
    )

    response = request.execute()

    video_id = response.get("id")

    auto.yt_video_id = video_id
    auto.save()

    print("✅ Uploaded to YouTube:", video_id)

    return response
'''    
