# 📁 marketing/services/facebook_service.py (REPLACE FULLY)
import logging
import requests

logger = logging.getLogger(__name__)

GRAPH_BASE = "https://graph.facebook.com/v25.0"
TIMEOUT = 30


class FacebookService:

    @staticmethod
    def _handle_response(resp):
        try:
            data = resp.json()
        except Exception:
            raise Exception(f"Invalid JSON response: {resp.text}")

        if "error" in data:
            err = data["error"]
            raise Exception(f"[FB ERROR] {err.get('message')} | code={err.get('code')}")

        return data

    # ─────────────────────────────
    # POST TO PAGE
    # ─────────────────────────────
    @staticmethod
    def publish_post(page_id, access_token, message):
        url = f"{GRAPH_BASE}/{page_id}/feed"

        resp = requests.post(
            url,
            data={
                "message": message,
                "access_token": access_token
            },
            timeout=TIMEOUT
        )

        return FacebookService._handle_response(resp)

    # ─────────────────────────────
    # IMAGE POST
    # ─────────────────────────────
    @staticmethod
    def publish_photo(page_id, access_token, image_url, caption):
        url = f"{GRAPH_BASE}/{page_id}/photos"

        resp = requests.post(
            url,
            data={
                "url": image_url,
                "caption": caption,
                "access_token": access_token
            },
            timeout=TIMEOUT
        )

        return FacebookService._handle_response(resp)

    # ─────────────────────────────
    # MULTI IMAGE (CAROUSEL)
    # ─────────────────────────────
    @staticmethod
    def publish_gallery(page_id, access_token, images, message):
        media_ids = []

        # 1. Upload unpublished images
        for img in images:
            r = requests.post(
                f"{GRAPH_BASE}/{page_id}/photos",
                data={
                    "url": img,
                    "published": "false",
                    "access_token": access_token
                },
                timeout=TIMEOUT
            )
            data = FacebookService._handle_response(r)
            media_ids.append({"media_fbid": data["id"]})

        # 2. Create post
        payload = {
            "message": message,
            "attached_media": media_ids,
            "access_token": access_token
        }

        r = requests.post(
            f"{GRAPH_BASE}/{page_id}/feed",
            json=payload,
            timeout=TIMEOUT
        )

        return FacebookService._handle_response(r)

    # ─────────────────────────────
    # VIDEO (REELS / VIDEO)
    # ─────────────────────────────
    @staticmethod
    def publish_video(page_id, access_token, video_url, description):
        url = f"{GRAPH_BASE}/{page_id}/videos"

        resp = requests.post(
            url,
            data={
                "file_url": video_url,
                "description": description,
                "access_token": access_token
            },
            timeout=TIMEOUT
        )

        return FacebookService._handle_response(resp)








'''
# marketing/services/facebook_service.py
import json, logging, requests
logger = logging.getLogger(__name__)
GRAPH_BASE = "https://graph.facebook.com/v25.0"
TIMEOUT    = 30
MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_IMAGE_TYPES = {
    "image/jpeg", "image/jpg", "image/png", "image/gif",
    "image/tiff", "image/heif", "image/heic", "image/webp",
}


def _fetch_headers(url: str) -> tuple[str, int]:
    try:
        r = requests.head(url, timeout=TIMEOUT, allow_redirects=True)
        if r.ok:
            ctype = (r.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            clen = r.headers.get("Content-Length")
            size = int(clen) if clen and clen.isdigit() else -1
            return ctype, size
    except Exception:
        pass
    try:
        r = requests.get(url, timeout=TIMEOUT, stream=True, allow_redirects=True)
        if r.ok:
            ctype = (r.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            clen = r.headers.get("Content-Length")
            size = int(clen) if clen and clen.isdigit() else -1
            return ctype, size
    except Exception:
        pass
    return "", -1


def _is_image_acceptable(url: str) -> bool:
    ctype, size = _fetch_headers(url)
    if ctype and ctype not in ALLOWED_IMAGE_TYPES:
        return False
    if size > MAX_IMAGE_BYTES:
        return False
    return True



class FacebookService:
    @staticmethod
    def publish_post(message, image_data=None, page_tokens=None):
        results = []

        for page in page_tokens:
            pid = page["page_id"]
            token = page["access_token"]

            url = f"{GRAPH_BASE}/{pid}/feed"

            payload = {
                "message": message,
                "access_token": token
            }

            try:
                r = requests.post(url, data=payload, timeout=30)
                data = r.json()

                if "error" in data:
                    raise Exception(data["error"]["message"])

                results.append({"id": data.get("id")})

            except Exception as e:
                results.append({"error": str(e)})

        return results

    @staticmethod
    def publish_to_group(group_id: str, message: str, access_token: str, image_urls: list = None) -> dict:
        """
        Publishes a post to a Facebook Group.
        Supports text-only or multi-photo posts.
        """
        if not image_urls:
            # Text only
            r = requests.post(
                f"{GRAPH_BASE}/{group_id}/feed",
                data={"message": message, "access_token": access_token},
                timeout=TIMEOUT
            )
        elif len(image_urls) == 1:
            # Single photo
            r = requests.post(
                f"{GRAPH_BASE}/{group_id}/photos",
                data={
                    "url": image_urls[0],
                    "caption": message,
                    "access_token": access_token
                },
                timeout=TIMEOUT
            )
        else:
            # Multi photo: 1. Upload each photo as unpublished
            ids = []
            for url in image_urls:
                try:
                    up = requests.post(
                        f"{GRAPH_BASE}/{group_id}/photos",
                        data={"url": url, "published": "false", "access_token": access_token},
                        timeout=TIMEOUT
                    )
                    if up.ok and "id" in up.json():
                        ids.append(up.json()["id"])
                except Exception as e:
                    logger.warning("[FacebookService] Group image upload failed: %s", e)

            if not ids:
                return FacebookService.publish_to_group(group_id, message, access_token)

            # 2. Attach media to a feed post
            payload = {"message": message, "access_token": access_token}
            for i, photo_id in enumerate(ids):
                payload[f"attached_media[{i}]"] = json.dumps({"media_fbid": photo_id})
            
            r = requests.post(f"{GRAPH_BASE}/{group_id}/feed", data=payload, timeout=TIMEOUT)

        if not r.ok:
            logger.error("[FacebookService] Group post error %s: %s", r.status_code, r.text)
            raise ValueError(f"Facebook Group error {r.status_code}: {r.text}")
        
        return r.json()

    @staticmethod
    def _post_text(pid, tok, message):
        r = requests.post(f"{GRAPH_BASE}/{pid}/feed", data={"message":message,"access_token":tok}, timeout=TIMEOUT)
        if not r.ok:
            logger.error("[FacebookService] feed error %s: %s", r.status_code, r.text)
            raise ValueError(f"Facebook feed error {r.status_code}: {r.text}")
        r.raise_for_status(); return r.json()

    @staticmethod
    def _post_single(pid, tok, message, url, alt=""):
        p = {"url":url,"caption":message,"access_token":tok}
        if alt: p["name"] = alt[:255]
        r = requests.post(f"{GRAPH_BASE}/{pid}/photos", data=p, timeout=TIMEOUT)
        if not r.ok:
            logger.error("[FacebookService] photo error %s: %s", r.status_code, r.text)
            raise ValueError(f"Facebook photo error {r.status_code}: {r.text}")
        r.raise_for_status(); return r.json()

    @staticmethod
    def _post_gallery(pid, tok, message, images):
        ids = []
        for img in images:
            try:
                p = {"url":img["url"],"published":"false","access_token":tok}
                if img.get("alt_text"): p["name"] = img["alt_text"][:255]
                up = requests.post(f"{GRAPH_BASE}/{pid}/photos", data=p, timeout=TIMEOUT)
                if not up.ok:
                    logger.error("[FacebookService] gallery upload error %s: %s", up.status_code, up.text)
                    raise ValueError(f"Facebook gallery upload error {up.status_code}: {up.text}")
                up.raise_for_status()
                if "id" in up.json(): ids.append(up.json()["id"])
            except Exception as e:
                logger.warning("[FacebookService] Image upload failed: %s", e)
        if not ids:
            return FacebookService._post_text(pid, tok, message)
        payload = {"message":message,"access_token":tok}
        for i,photo_id in enumerate(ids):
            payload[f"attached_media[{i}]"] = json.dumps({"media_fbid":photo_id})
        r = requests.post(f"{GRAPH_BASE}/{pid}/feed", data=payload, timeout=TIMEOUT)
        if not r.ok:
            logger.error("[FacebookService] gallery feed error %s: %s", r.status_code, r.text)
            raise ValueError(f"Facebook gallery feed error {r.status_code}: {r.text}")
        r.raise_for_status(); return r.json()
'''


