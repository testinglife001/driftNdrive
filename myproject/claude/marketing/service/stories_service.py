# marketing/services/stories_service.py
import logging, requests
from django.utils import timezone
logger = logging.getLogger(__name__)
GRAPH_BASE = "https://graph.facebook.com/v25.0"

class StoriesService:
    @staticmethod
    def publish_story(story_obj):
        story_obj.status = "processing"; story_obj.save(update_fields=["status"])
        try:
            if story_obj.story_type == "photo":
                result = StoriesService._photo(story_obj)
            else:
                result = StoriesService._video(story_obj)
            story_obj.fb_story_id = result.get("id","")
            story_obj.status = "published"; story_obj.published_at = timezone.now()
            story_obj.save(update_fields=["fb_story_id","status","published_at"])
            return result
        except Exception as e:
            story_obj.status="failed"; story_obj.error_message=str(e)
            story_obj.save(update_fields=["status","error_message"]); raise

    @staticmethod
    def _photo(s):
        pid, tok = s.facebook_page.page_id, s.facebook_page.access_token
        p = {"url":s.media_url,"access_token":tok}
        if s.link_url: p["link"] = s.link_url
        r = requests.post(f"{GRAPH_BASE}/{pid}/photo_stories", data=p, timeout=30)
        r.raise_for_status(); return r.json()

    @staticmethod
    def _video(s):
        pid, tok = s.facebook_page.page_id, s.facebook_page.access_token
        init = requests.post(f"{GRAPH_BASE}/{pid}/video_stories",
                             params={"upload_phase":"start","access_token":tok}, timeout=30)
        init.raise_for_status()
        d = init.json(); vid, url = d["video_id"], d["upload_url"]
        up = requests.post(url, headers={"Authorization":f"OAuth {tok}","file_url":s.media_url}, timeout=120)
        up.raise_for_status()
        r = requests.post(f"{GRAPH_BASE}/{pid}/video_stories",
                          data={"video_id":vid,"upload_phase":"finish","access_token":tok,"published":True}, timeout=30)
        r.raise_for_status(); return r.json()
