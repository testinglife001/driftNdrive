# 📁 marketing/services/facebook_service.py (REPLACE FULLY)
import json
import logging
import requests
from django.conf import settings

logger = logging.getLogger(__name__)

GRAPH_BASE = getattr(settings, "FACEBOOK_GRAPH_BASE_URL", "https://graph.facebook.com/v25.0")
TIMEOUT = 30
MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_IMAGE_TYPES = {
    "image/jpeg", "image/jpg", "image/png", "image/gif",
    "image/tiff", "image/heif", "image/heic", "image/webp",
}

class FacebookService:
    @staticmethod
    def _handle_response(resp):
        try:
            data = resp.json()
        except Exception:
            raise Exception(f"Invalid JSON response: {resp.text}")

        if "error" in data:
            err = data["error"]
            msg = err.get("message")
            code = err.get("code")
            logger.error(f"[FB ERROR] {msg} | code={code}")
            raise Exception(f"Facebook API Error: {msg} (Code: {code})")

        return data

    @staticmethod
    def publish_post(message, image_data=None, page_tokens=None):
        """
        Main entry point for publishing to one or more pages.
        Handles both text-only and multi-image posts.
        """
        if not page_tokens:
            logger.warning("No page tokens provided for Facebook publishing.")
            return []

        results = []
        for page in page_tokens:
            pid = page.get("page_id")
            token = page.get("access_token")
            
            if not pid or not token:
                results.append({"error": "Missing page_id or access_token"})
                continue

            try:
                if not image_data:
                    res = FacebookService._post_text(pid, token, message)
                elif len(image_data) == 1:
                    img_url = image_data[0].get("url")
                    alt_text = image_data[0].get("alt_text", "")
                    res = FacebookService._post_single(pid, token, message, img_url, alt_text)
                else:
                    res = FacebookService._post_gallery(pid, token, message, image_data)
                
                results.append(res)
            except Exception as e:
                results.append({"error": str(e)})

        return results

    @staticmethod
    def _post_text(pid, tok, message):
        url = f"{GRAPH_BASE}/{pid}/feed"
        resp = requests.post(
            url,
            data={"message": message, "access_token": tok},
            timeout=TIMEOUT
        )
        return FacebookService._handle_response(resp)

    @staticmethod
    def _post_single(pid, tok, message, url, alt=""):
        endpoint = f"{GRAPH_BASE}/{pid}/photos"
        payload = {"url": url, "caption": message, "access_token": tok}
        if alt:
            payload["name"] = alt[:255]
        
        resp = requests.post(endpoint, data=payload, timeout=TIMEOUT)
        return FacebookService._handle_response(resp)

    @staticmethod
    def _post_gallery(pid, tok, message, images):
        ids = []
        for img in images:
            try:
                payload = {
                    "url": img["url"],
                    "published": "false",
                    "access_token": tok
                }
                if img.get("alt_text"):
                    payload["name"] = img["alt_text"][:255]
                
                resp = requests.post(f"{GRAPH_BASE}/{pid}/photos", data=payload, timeout=TIMEOUT)
                data = FacebookService._handle_response(resp)
                if "id" in data:
                    ids.append(data["id"])
            except Exception as e:
                logger.warning(f"[FacebookService] Image upload failed for gallery: {e}")

        if not ids:
            return FacebookService._post_text(pid, tok, message)

        payload = {"message": message, "access_token": tok}
        attached_media = [json.dumps({"media_fbid": photo_id}) for photo_id in ids]
        
        # Requests doesn't automatically handle list of strings for same key in 'data' dictionary well for FB API
        # but FB expects attached_media[0], attached_media[1]...
        form_data = payload.copy()
        for i, media_id in enumerate(attached_media):
            form_data[f"attached_media[{i}]"] = media_id

        resp = requests.post(f"{GRAPH_BASE}/{pid}/feed", data=form_data, timeout=TIMEOUT)
        return FacebookService._handle_response(resp)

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

    @staticmethod
    def publish_to_group(group_id, message, access_token, image_urls=None):
        """
        Publishes a post to a Facebook Group.
        """
        try:
            if not image_urls:
                endpoint = f"{GRAPH_BASE}/{group_id}/feed"
                payload = {"message": message, "access_token": access_token}
                resp = requests.post(endpoint, data=payload, timeout=TIMEOUT)
            elif len(image_urls) == 1:
                endpoint = f"{GRAPH_BASE}/{group_id}/photos"
                payload = {
                    "url": image_urls[0],
                    "caption": message,
                    "access_token": access_token
                }
                resp = requests.post(endpoint, data=payload, timeout=TIMEOUT)
            else:
                # Multi-photo group post (similar logic to gallery)
                ids = []
                for url in image_urls:
                    up_resp = requests.post(
                        f"{GRAPH_BASE}/{group_id}/photos",
                        data={"url": url, "published": "false", "access_token": access_token},
                        timeout=TIMEOUT
                    )
                    up_data = FacebookService._handle_response(up_resp)
                    if "id" in up_data:
                        ids.append(up_data["id"])

                if not ids:
                    return FacebookService.publish_to_group(group_id, message, access_token)

                payload = {"message": message, "access_token": access_token}
                form_data = payload.copy()
                for i, photo_id in enumerate(ids):
                    form_data[f"attached_media[{i}]"] = json.dumps({"media_fbid": photo_id})
                
                resp = requests.post(f"{GRAPH_BASE}/{group_id}/feed", data=form_data, timeout=TIMEOUT)

            return FacebookService._handle_response(resp)
        except Exception as e:
            logger.error(f"[FacebookService] Group post error: {e}")
            raise


