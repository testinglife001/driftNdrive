# automobile/services/youtube.py
import os
import json
import tempfile
import re
import requests
from django.conf import settings


def _refresh_credentials(credentials, token_path=None):
    from google.auth.transport.requests import Request

    if credentials.expired and credentials.refresh_token:
        print("YT: Refreshing expired token...")
        credentials.refresh(Request())
        if token_path:
            with open(token_path, "w", encoding="utf-8") as f:
                payload = credentials.to_json()
                if token_path.lower().endswith(".js"):
                    f.write("module.exports = ")
                    f.write(payload)
                    f.write(";\n")
                else:
                    f.write(payload)
    return credentials


def _parse_token_file(token_path: str) -> dict:
    with open(token_path, "r", encoding="utf-8") as f:
        raw = f.read().strip()
    if raw.startswith("module.exports"):
        match = re.search(r"module\.exports\s*=\s*(\{.*\})\s*;?\s*$", raw, re.DOTALL)
        if match:
            raw = match.group(1)
    elif raw.startswith("export default"):
        match = re.search(r"export default\s*(\{.*\})\s*;?\s*$", raw, re.DOTALL)
        if match:
            raw = match.group(1)
    raw = re.sub(r",(\s*[}\]])", r"\1", raw)
    raw = re.sub(r"([{\[,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:", r'\1"\2":', raw)
    return json.loads(raw)


def _get_youtube_credentials():
    from google.oauth2.credentials import Credentials
    from datetime import datetime
    import json

    creds_data = settings.YOUTUBE_CREDENTIALS
    token_path = None
    if isinstance(getattr(settings, "YOUTUBE_CREDENTIALS_PATH", None), str):
        token_path = settings.YOUTUBE_CREDENTIALS_PATH

    # If already a Credentials object, just use it directly
    if isinstance(creds_data, Credentials):
        return _refresh_credentials(creds_data)

    # If it's a file path string, load it
    if isinstance(creds_data, str) and os.path.exists(creds_data):
        token_path = creds_data
    if token_path and os.path.exists(token_path):
        creds_data = _parse_token_file(token_path)

    if not creds_data:
        return None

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

    return _refresh_credentials(credentials, token_path=token_path)


def _get_youtube_channel_credentials():
    from google.oauth2.credentials import Credentials

    channels = getattr(settings, "YOUTUBE_CHANNELS", [])
    if channels:
        credentials = []
        for channel in channels:
            token_file = channel.get("token_file")
            if not token_file or not os.path.exists(token_file):
                credentials.append(
                    {
                        "name": channel.get("name", ""),
                        "channel_id": channel.get("channel_id", ""),
                        "error": f"token file not found: {token_file}",
                    }
                )
                continue
            try:
                creds = Credentials.from_authorized_user_file(token_file)
                credentials.append(
                    {
                        "name": channel.get("name", ""),
                        "channel_id": channel.get("channel_id", ""),
                        "token_file": token_file,
                        "credentials": _refresh_credentials(creds, token_path=token_file),
                    }
                )
            except Exception as exc:
                credentials.append(
                    {
                        "name": channel.get("name", ""),
                        "channel_id": channel.get("channel_id", ""),
                        "token_file": token_file,
                        "error": str(exc),
                    }
                )
        return credentials

    creds = _get_youtube_credentials()
    if not creds:
        return []
    return [
        {
            "name": "default",
            "channel_id": getattr(settings, "YOUTUBE_CHANNEL_ID", ""),
            "credentials": creds,
        }
    ]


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
        channel_credentials = _get_youtube_channel_credentials()
        if not channel_credentials:
            return {"error": "no_youtube_credentials"}

        title = (content.youtube_title or content.automobile.title)[:100]
        description = content.youtube_description or ""
        tags = content.hashtags if isinstance(content.hashtags, list) else []
        uploads = []

        for channel in channel_credentials:
            channel_name = channel.get("name") or channel.get("channel_id") or "youtube"
            if channel.get("error"):
                uploads.append(
                    {
                        "channel": channel_name,
                        "channel_id": channel.get("channel_id", ""),
                        "error": channel["error"],
                    }
                )
                continue

            try:
                youtube = build("youtube", "v3", credentials=channel["credentials"])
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

                print(f"YT: Uploading video to {channel_name}...")
                response = request.execute()
                video_id = response.get("id", "")
                uploads.append(
                    {
                        "channel": channel_name,
                        "channel_id": channel.get("channel_id", ""),
                        "id": video_id,
                        "url": f"https://www.youtube.com/watch?v={video_id}" if video_id else "",
                    }
                )
                print(f"YT response for {channel_name}: {response}")
            except Exception as exc:
                uploads.append(
                    {
                        "channel": channel_name,
                        "channel_id": channel.get("channel_id", ""),
                        "error": str(exc),
                    }
                )

    finally:
        if cleanup_path and os.path.exists(cleanup_path):
            try:
                os.remove(cleanup_path)
            except OSError:
                pass

    first_success = next((upload for upload in uploads if upload.get("id")), {})

    return {
        "id": first_success.get("id", ""),
        "url": first_success.get("url", ""),
        "uploads": uploads,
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
