# marketing/services/facebook_service.py
import json, logging, requests
logger = logging.getLogger(__name__)
GRAPH_BASE = "https://graph.facebook.com/v25.0"
TIMEOUT    = 30

class FacebookService:
    @staticmethod
    def publish_post(message:str, image_data:list=None, image_urls:list=None, page_tokens:list=None)->list:
        page_tokens = page_tokens or []
        if image_data:
            images = [{"url":d["url"],"alt_text":d.get("alt_text","")} for d in image_data if d.get("url")]
        else:
            images = [{"url":u,"alt_text":""} for u in (image_urls or []) if u]
        results = []
        for page in page_tokens:
            pid, tok = page["page_id"], page["access_token"]
            try:
                if not images:
                    r = FacebookService._post_text(pid, tok, message)
                elif len(images)==1:
                    r = FacebookService._post_single(pid, tok, message, images[0]["url"], images[0]["alt_text"])
                else:
                    r = FacebookService._post_gallery(pid, tok, message, images)
                results.append({"page_id":pid, **r})
            except Exception as e:
                logger.exception("[FacebookService] Failed page %s", pid)
                results.append({"page_id":pid,"error":str(e)})
        return results

    @staticmethod
    def _post_text(pid, tok, message):
        r = requests.post(f"{GRAPH_BASE}/{pid}/feed", data={"message":message,"access_token":tok}, timeout=TIMEOUT)
        r.raise_for_status(); return r.json()

    @staticmethod
    def _post_single(pid, tok, message, url, alt=""):
        p = {"url":url,"caption":message,"access_token":tok}
        if alt: p["name"] = alt[:255]
        r = requests.post(f"{GRAPH_BASE}/{pid}/photos", data=p, timeout=TIMEOUT)
        r.raise_for_status(); return r.json()

    @staticmethod
    def _post_gallery(pid, tok, message, images):
        ids = []
        for img in images:
            try:
                p = {"url":img["url"],"published":"false","access_token":tok}
                if img.get("alt_text"): p["name"] = img["alt_text"][:255]
                up = requests.post(f"{GRAPH_BASE}/{pid}/photos", data=p, timeout=TIMEOUT)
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
        r.raise_for_status(); return r.json()
