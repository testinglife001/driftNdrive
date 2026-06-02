# marketing/services/stories_service.py
import logging, requests
import cloudinary.uploader
from django.utils import timezone
from urllib.parse import urlparse
logger = logging.getLogger(__name__)
GRAPH_BASE = "https://graph.facebook.com/v25.0"
TIMEOUT = 30
MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_IMAGE_TYPES = {
    "image/jpeg", "image/jpg", "image/png", "image/gif",
    "image/tiff", "image/heif", "image/heic", "image/webp",
}


'''
def _is_probably_asset_url(url: str) -> bool:
    path = (urlparse(url).path or "").lower()
    return any(path.endswith(ext) for ext in [".jpg", ".jpeg", ".png", ".gif", ".webp", ".heic", ".heif"])

# before sending link
if s.link_url and _is_probably_asset_url(s.link_url):
    logger.warning("[StoriesService] link_url looks like an asset URL, ignoring: %s", s.link_url)
else:
    payload["link"] = s.link_url
'''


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


def _ensure_public_image(url: str) -> str:
    try:
        r = requests.get(url, timeout=TIMEOUT, stream=False, allow_redirects=True)
        if not r.ok:
            return ""

        ctype = (r.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        if ctype and ctype not in ALLOWED_IMAGE_TYPES:
            return ""

        content = r.content
        if not content or len(content) > MAX_IMAGE_BYTES:
            return ""

        # If already Cloudinary, reuse it
        if "res.cloudinary.com" in url:
            return url

        up = cloudinary.uploader.upload(
            content,
            folder="car_earth/stories",
            resource_type="image",
            format="jpg",
        )
        return up.get("secure_url", "") or ""
    except Exception as exc:
        logger.warning("[StoriesService] Re-upload failed: %s", exc)
        return ""
    

def _download_binary(url: str) -> tuple[bytes, str]:
    r = requests.get(url, timeout=120, stream=True, allow_redirects=True)
    if not r.ok:
        raise ValueError(f"Failed to download media: {r.status_code}")
    ctype = (r.headers.get("Content-Type") or "").split(";")[0].strip().lower()
    data = r.content
    if not data:
        raise ValueError("Downloaded media is empty")
    return data, (ctype or "application/octet-stream")

class StoriesService:
    @staticmethod
    def publish_story(story_obj):
        story_obj.status = "processing"
        story_obj.save(update_fields=["status"])

        try:
            if story_obj.story_type == "photo":
                if not story_obj.media_url:
                    raise ValueError("Missing media_url for story photo")
                ctype, size = _fetch_headers(story_obj.media_url)
                if ctype and ctype not in ALLOWED_IMAGE_TYPES:
                    raise ValueError(f"Invalid photo content-type: {ctype}")
                if size > MAX_IMAGE_BYTES:
                    raise ValueError(f"Photo too large: {size} bytes")

            if story_obj.story_type == "photo":
                result = StoriesService._photo(story_obj)
            else:
                result = StoriesService._video(story_obj)

            logger.info("[StoriesService] publish result: %s", result)

            story_id = result.get("id") or result.get("post_id") or ""

            logger.info(
                "[StoriesService] resolved story_id=%s for story=%s",
                story_id,
                story_obj.id,
            )

            if not story_id:
                raise ValueError(f"Story publish returned no id: {result}")

            story_obj.fb_story_id = story_id
            story_obj.status = "published"
            story_obj.published_at = timezone.now()
            story_obj.error_message = ""
            story_obj.save(update_fields=["fb_story_id", "status", "published_at", "error_message"])
            return result

        except Exception as e:
            story_obj.status = "failed"
            story_obj.error_message = str(e)
            story_obj.save(update_fields=["status", "error_message"])
            raise

    @staticmethod
    def _photo(s):
        pid, tok = s.facebook_page.page_id, s.facebook_page.access_token

        public_url = _ensure_public_image(s.media_url)
        if not public_url:
            raise ValueError("Story image URL is not accessible or too large; use a public JPG/PNG under 10MB.")

        # Step 1: create unpublished page photo
        photo_payload = {
            "url": public_url,
            "published": "false",
            "access_token": tok,
        }

        photo_resp = requests.post(
            f"{GRAPH_BASE}/{pid}/photos",
            data=photo_payload,
            timeout=TIMEOUT,
        )
        if not photo_resp.ok:
            logger.error("[StoriesService] create photo error %s: %s", photo_resp.status_code, photo_resp.text)
            raise ValueError(f"Create photo error {photo_resp.status_code}: {photo_resp.text}")

        photo_resp.raise_for_status()
        photo_data = photo_resp.json()
        photo_id = photo_data.get("id")

        logger.info("[StoriesService] uploaded unpublished photo: %s", photo_data)

        if not photo_id:
            raise ValueError(f"Photo upload succeeded but no photo id returned: {photo_data}")

        # Step 2: publish as story using photo_id
        story_payload = {
            "photo_id": photo_id,
            "access_token": tok,
        }

        # link is optional; only send if you have a real destination URL
        if s.link_url and s.link_url.strip():
            story_payload["link"] = s.link_url.strip()

        story_resp = requests.post(
            f"{GRAPH_BASE}/{pid}/photo_stories",
            data=story_payload,
            timeout=TIMEOUT,
        )
        if not story_resp.ok:
            logger.error("[StoriesService] photo story error %s: %s", story_resp.status_code, story_resp.text)
            raise ValueError(f"Story photo error {story_resp.status_code}: {story_resp.text}")

        story_resp.raise_for_status()
        return story_resp.json()

    @staticmethod
    def _video(s):
        pid, tok = s.facebook_page.page_id, s.facebook_page.access_token
        init = requests.post(f"{GRAPH_BASE}/{pid}/video_stories",
                             params={"upload_phase":"start","access_token":tok}, timeout=TIMEOUT)
        if not init.ok:
            logger.error("[StoriesService] init error %s: %s", init.status_code, init.text)
            raise ValueError(f"Story init error {init.status_code}: {init.text}")
        init.raise_for_status()
        d = init.json(); vid, url = d["video_id"], d["upload_url"]
        data, ctype = _download_binary(s.media_url)
        up = requests.post(
            url,
            headers={"Authorization":f"OAuth {tok}","Content-Type":ctype},
            data=data,
            timeout=180,
        )
        if not up.ok:
            logger.error("[StoriesService] upload error %s: %s", up.status_code, up.text)
            raise ValueError(f"Story upload error {up.status_code}: {up.text}")
        up.raise_for_status()
        r = requests.post(f"{GRAPH_BASE}/{pid}/video_stories",
                          data={"video_id":vid,"upload_phase":"finish","access_token":tok,"published":True}, timeout=TIMEOUT)
        if not r.ok:
            logger.error("[StoriesService] finish error %s: %s", r.status_code, r.text)
            raise ValueError(f"Story finish error {r.status_code}: {r.text}")
        r.raise_for_status(); return r.json()
