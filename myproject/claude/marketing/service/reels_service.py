# marketing/services/reels_service.py
import logging, requests
from django.utils import timezone
logger = logging.getLogger(__name__)
GRAPH_BASE = "https://graph.facebook.com/v25.0"

class ReelsService:
    @staticmethod
    def publish_reel(reel_obj):
        reel_obj.status = "uploading"; reel_obj.save(update_fields=["status"])
        pid, tok = reel_obj.facebook_page.page_id, reel_obj.facebook_page.access_token
        try:
            vid, url = ReelsService._init(pid, tok)
            reel_obj.fb_video_id = vid; reel_obj.save(update_fields=["fb_video_id"])
            ReelsService._upload(url, tok, reel_obj.video_url)
            reel_obj.status = "processing"; reel_obj.save(update_fields=["status"])
            result = ReelsService._finish(pid, tok, vid, reel_obj)
            reel_obj.fb_reel_id = result.get("id", vid)
            reel_obj.status = "published"; reel_obj.published_at = timezone.now()
            reel_obj.save(update_fields=["fb_reel_id","status","published_at"]); return result
        except Exception as e:
            reel_obj.status="failed"; reel_obj.error_message=str(e)
            reel_obj.save(update_fields=["status","error_message"]); raise

    @staticmethod
    def _init(pid, tok):
        r = requests.post(f"{GRAPH_BASE}/{pid}/video_reels",
                          params={"upload_phase":"start","access_token":tok}, timeout=30)
        r.raise_for_status(); d = r.json(); return d["video_id"], d["upload_url"]

    @staticmethod
    def _upload(url, tok, video_url):
        r = requests.post(url, headers={"Authorization":f"OAuth {tok}","file_url":video_url}, timeout=120)
        r.raise_for_status()

    @staticmethod
    def _finish(pid, tok, vid, reel_obj):
        p = {"video_id":vid,"upload_phase":"finish","access_token":tok,"video_state":"PUBLISHED","description":reel_obj.description or ""}
        if reel_obj.thumbnail_url: p["thumb"] = reel_obj.thumbnail_url
        r = requests.post(f"{GRAPH_BASE}/{pid}/video_reels", data=p, timeout=30)
        r.raise_for_status(); return r.json()
