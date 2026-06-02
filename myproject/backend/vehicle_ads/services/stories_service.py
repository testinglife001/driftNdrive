# marketing/services/stories_service.py
"""
Facebook Page Stories via Graph API v21.0

CORRECT Photo Story flow:
  1. Upload photo (published=false) → GET photo_id
  2. POST /{page-id}/photo_stories  with photo_ids=[photo_id]

CORRECT Video Story flow:
  1. POST /{page-id}/video_stories?upload_phase=start  → video_id, upload_url
  2. POST upload_url  (Authorization: OAuth <token>, file_url: <video_url>)
  3. POST /{page-id}/video_stories  upload_phase=finish, video_id=xxx, published=true

The old code was posting to /photos directly which publishes to the FEED, not Stories.

Caption AI: Scroll-stopping, emoji-rich, Bangla+English mix, price-led, FOMO-driven.
"""

import logging
import requests
from django.utils import timezone

logger     = logging.getLogger(__name__)
GRAPH_BASE = "https://graph.facebook.com/v21.0"
TIMEOUT    = 30


class StoriesService:

    # ─────────────────────────────────────────────────────────────────────────
    # PUBLIC: Publish
    # ─────────────────────────────────────────────────────────────────────────

    @staticmethod
    def publish_story(story_obj):
        story_obj.status = "processing"
        story_obj.save(update_fields=["status"])
        try:
            if story_obj.story_type == "photo":
                result = StoriesService._publish_photo_story(story_obj)
            else:
                result = StoriesService._publish_video_story(story_obj)

            story_obj.fb_story_id  = result.get("id", result.get("success", ""))
            story_obj.status       = "published"
            story_obj.published_at = timezone.now()
            story_obj.save(update_fields=["fb_story_id", "status", "published_at"])
            return result
        except Exception as e:
            story_obj.status        = "failed"
            story_obj.error_message = str(e)
            story_obj.save(update_fields=["status", "error_message"])
            raise

    # ─────────────────────────────────────────────────────────────────────────
    # PHOTO STORY  — correct 2-step flow
    # ─────────────────────────────────────────────────────────────────────────

    @staticmethod
    def _publish_photo_story(story_obj) -> dict:
        """
        Step 1: Upload photo as unpublished to get a photo_id.
        Step 2: POST to /photo_stories with that photo_id.

        Official docs:
        https://developers.facebook.com/docs/pages/publishing-on-pages/photo-stories
        """
        page_id = story_obj.facebook_page.page_id
        token   = story_obj.facebook_page.access_token

        # ── Step 1: upload the image (unpublished) ───────────────────
        upload_resp = requests.post(
            f"{GRAPH_BASE}/{page_id}/photos",
            data={
                "url":         story_obj.media_url,
                "published":   "false",
                "access_token": token,
            },
            timeout=TIMEOUT,
        )
        upload_resp.raise_for_status()
        upload_data = upload_resp.json()
        photo_id = upload_data.get("id")
        if not photo_id:
            raise ValueError(f"Photo upload returned no id: {upload_data}")

        # ── Step 2: publish as a Story ───────────────────────────────
        story_resp = requests.post(
            f"{GRAPH_BASE}/{page_id}/photo_stories",
            data={
                "photo_ids":    photo_id,   # single id string — FB accepts comma-separated too
                "access_token": token,
            },
            timeout=TIMEOUT,
        )
        story_resp.raise_for_status()
        return story_resp.json()

    # ─────────────────────────────────────────────────────────────────────────
    # VIDEO STORY  — 3-step resumable upload
    # ─────────────────────────────────────────────────────────────────────────

    @staticmethod
    def _publish_video_story(story_obj) -> dict:
        """
        Official docs:
        https://developers.facebook.com/docs/pages/publishing-on-pages/video-stories
        """
        page_id = story_obj.facebook_page.page_id
        token   = story_obj.facebook_page.access_token

        # ── Step 1: initialise upload ────────────────────────────────
        init_resp = requests.post(
            f"{GRAPH_BASE}/{page_id}/video_stories",
            params={
                "upload_phase":  "start",
                "access_token":  token,
            },
            timeout=TIMEOUT,
        )
        init_resp.raise_for_status()
        init_data  = init_resp.json()
        video_id   = init_data["video_id"]
        upload_url = init_data["upload_url"]

        # ── Step 2: transfer the video bytes ─────────────────────────
        upload_resp = requests.post(
            upload_url,
            headers={
                "Authorization": f"OAuth {token}",
                "file_url":      story_obj.media_url,
            },
            timeout=120,
        )
        upload_resp.raise_for_status()

        # ── Step 3: publish ──────────────────────────────────────────
        finish_resp = requests.post(
            f"{GRAPH_BASE}/{page_id}/video_stories",
            data={
                "video_id":     video_id,
                "upload_phase": "finish",
                "access_token": token,
                "published":    "true",
            },
            timeout=TIMEOUT,
        )
        finish_resp.raise_for_status()
        return finish_resp.json()

    # ─────────────────────────────────────────────────────────────────────────
    # AI CAPTION — scroll-stopping, FOMO-driven, price-led
    # ─────────────────────────────────────────────────────────────────────────

    @staticmethod
    def generate_story_caption(product, story_type: str = "photo") -> str:
        from .ai_service import AIService

        specs = []
        if product.engine:   specs.append(product.engine)
        if product.mileage:  specs.append(f"{product.mileage} KM")
        if product.auction_grade: specs.append(f"Grade {product.auction_grade}")
        spec_line = " · ".join(specs)

        video_cta = "▶ Watch till the end 🔥" if story_type == "video" else ""

        prompt = f"""You are writing a Facebook Story caption for Car Earth — a premium Japanese car importer in Baridhara, Dhaka.

VEHICLE:
  {product.model_year} {product.brand} {product.name} {product.grade}
  Price: ৳{product.price} BDT
  Color: {product.color}
  Specs: {spec_line}
  Auction Grade: {product.auction_grade}
  Features: {product.features or ''}

RULES — every single one is MANDATORY:
1. MAXIMUM 5 lines total — Stories are read in 3 seconds, be ruthless
2. Line 1: ONE drop-dead gorgeous emoji + the car name + year. Make it cinematic.
3. Line 2: Price in BOLD feeling — make ৳{product.price} feel like a steal, not a cost
4. Line 3: Most jaw-dropping spec (auction grade, mileage, or headline feature)
5. Line 4: Scarcity + urgency — "এটি শেষ হয়ে যাওয়ার আগেই" or "Only 1 unit. Don't sleep."
6. Line 5: CTA — "📞 01617-063739  |  Swipe Up ↑  Car Earth Baridhara"
7. Use Bangla + English mix — emotion in Bangla, specs in English
8. NO hashtags in story captions
9. {video_cta}
10. Make every word earn its place. If it doesn't stop the scroll — cut it.

Return ONLY the caption text, nothing else."""

        try:
            client = AIService._ai_client()
            resp = client.chat.completions.create(
                model="rotating-ai",
                max_tokens=180,
                temperature=0.9,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "You write magnetic, emotionally charged social media copy for Car Earth, "
                            "a luxury Japanese car importer in Baridhara, Dhaka. "
                            "Your captions are cinematic, urgent, and irresistible."
                        ),
                    },
                    {"role": "user", "content": prompt},
                ],
            )
            return resp.choices[0].message.content.strip()
        except Exception as e:
            logger.warning("[StoriesService] Caption generation failed: %s", e)
            return (
                f"🚗 {product.model_year} {product.brand} {product.name}\n"
                f"💰 মাত্র ৳{product.price} BDT — এই দামে এই গাড়ি?!\n"
                f"⭐ Auction Grade {product.auction_grade}  ·  {product.mileage} KM\n"
                f"⚡ মাত্র ১টি ইউনিট বাকি — দেরি করলেই মিস!\n"
                f"📞 01617-063739  |  Car Earth Baridhara"
            )
