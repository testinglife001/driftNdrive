# marketing/services/reels_service.py
import logging
import requests
from django.utils import timezone

logger = logging.getLogger(__name__)
GRAPH_BASE = "https://graph.facebook.com/v25.0"
TIMEOUT = 30


def _fetch_headers(url: str) -> tuple[str, int]:
    try:
        r = requests.head(url, timeout=TIMEOUT, allow_redirects=True)
        logger.info("[ReelsService] HEAD %s -> %s %s", url, r.status_code, r.headers.get("Content-Type"))
        if r.ok:
            ctype = (r.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            clen = r.headers.get("Content-Length")
            size = int(clen) if clen and clen.isdigit() else -1
            return ctype, size
    except Exception as e:
        logger.warning("[ReelsService] HEAD failed for %s: %s", url, e)

    try:
        r = requests.get(url, timeout=TIMEOUT, stream=True, allow_redirects=True)
        logger.info("[ReelsService] GET %s -> %s %s", url, r.status_code, r.headers.get("Content-Type"))
        if r.ok:
            ctype = (r.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            clen = r.headers.get("Content-Length")
            size = int(clen) if clen and clen.isdigit() else -1
            return ctype, size
    except Exception as e:
        logger.warning("[ReelsService] GET failed for %s: %s", url, e)

    return "", -1


def _download_binary(url: str) -> tuple[bytes, str, int]:
    r = requests.get(url, timeout=120, stream=True, allow_redirects=True)
    if not r.ok:
        raise ValueError(f"Failed to download video: {r.status_code}")
    ctype = (r.headers.get("Content-Type") or "").split(";")[0].strip().lower()
    data = r.content
    if not data:
        raise ValueError("Downloaded video is empty")
    return data, (ctype or "application/octet-stream"), len(data)


class ReelsService:
    @staticmethod
    def publish_reel(reel_obj):
        reel_obj.status = "uploading"
        reel_obj.error_message = ""
        reel_obj.save(update_fields=["status", "error_message"])

        pid = reel_obj.facebook_page.page_id
        tok = reel_obj.facebook_page.access_token

        if not reel_obj.video_url:
            reel_obj.status = "failed"
            reel_obj.error_message = "Missing video_url for reel upload"
            reel_obj.save(update_fields=["status", "error_message"])
            return None

        ctype, size = _fetch_headers(reel_obj.video_url)
        if ctype and not (ctype.startswith("video/") or ctype == "image/gif"):
            reel_obj.status = "failed"
            reel_obj.error_message = f"Invalid video content-type: {ctype}"
            reel_obj.save(update_fields=["status", "error_message"])
            return None

        try:
            vid, upload_url = ReelsService._init(
                pid,
                tok,
                file_size=size if size > 0 else None
            )
            reel_obj.fb_video_id = vid
            reel_obj.save(update_fields=["fb_video_id"])

            ReelsService._upload(upload_url, tok, reel_obj.video_url)

            reel_obj.status = "processing"
            reel_obj.save(update_fields=["status"])

            result = ReelsService._finish(pid, tok, vid, reel_obj)
            reel_obj.fb_reel_id = result.get("id", vid)
            reel_obj.status = "published"
            reel_obj.published_at = timezone.now()
            reel_obj.save(update_fields=["fb_reel_id", "status", "published_at"])
            return result

        except Exception as e:
            reel_obj.status = "failed"
            reel_obj.error_message = str(e)
            reel_obj.save(update_fields=["status", "error_message"])
            raise

    @staticmethod
    def _init(pid, tok, file_size=None):
        params = {
            "upload_phase": "start",
            "access_token": tok,
        }
        if file_size and file_size > 0:
            params["file_size"] = file_size

        r = requests.post(
            f"{GRAPH_BASE}/{pid}/video_reels",
            params=params,
            timeout=TIMEOUT,
        )
        if not r.ok:
            logger.error("[ReelsService] init error %s: %s", r.status_code, r.text)
            raise ValueError(f"Reel init error {r.status_code}: {r.text}")

        d = r.json()
        logger.info("[ReelsService] init response: %s", d)
        return d["video_id"], d["upload_url"]

    @staticmethod
    def _upload(upload_url, tok, video_url):
        data, source_ctype, data_len = _download_binary(video_url)

        headers = {
            "Authorization": f"OAuth {tok}",
            "offset": "0",
            "file_size": str(data_len),
            "Content-Type": "application/octet-stream",
            "Content-Length": str(data_len),
        }

        logger.info(
            "[ReelsService] upload bytes=%s source_ctype=%s upload_url=%s",
            data_len, source_ctype, upload_url
        )

        r = requests.post(
            upload_url,
            headers=headers,
            data=data,
            timeout=180,
        )

        if not r.ok:
            logger.error("[ReelsService] upload error %s: %s", r.status_code, r.text)
            raise ValueError(f"Reel upload error {r.status_code}: {r.text}")

        logger.info("[ReelsService] upload success: %s", r.text or "<empty>")

        try:
            return r.json() if r.text else {}
        except ValueError:
            return {"raw_response": r.text}

    @staticmethod
    def _finish(pid, tok, vid, reel_obj):
        payload = {
            "video_id": vid,
            "upload_phase": "finish",
            "access_token": tok,
            "video_state": "PUBLISHED",
            "description": reel_obj.description or "",
        }
        if reel_obj.thumbnail_url:
            payload["thumb"] = reel_obj.thumbnail_url

        r = requests.post(
            f"{GRAPH_BASE}/{pid}/video_reels",
            data=payload,
            timeout=TIMEOUT,
        )
        if not r.ok:
            logger.error("[ReelsService] finish error %s: %s", r.status_code, r.text)
            raise ValueError(f"Reel finish error {r.status_code}: {r.text}")

        return r.json()