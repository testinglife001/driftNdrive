# automobile/tasks.py
from celery import shared_task
from .models import Automobile, AutomobileContent, ScheduledPost
from .services.ai_content import generate_content
from .services.pipeline import run_pipeline
from .services.youtube import upload_youtube
from .services.facebook import post_to_facebook
from .services.instagram import publish_instagram
from .services.video_generator import generate_slideshow_video
from autovehicle.services.media_generation import AutoVehicleMediaService
from common.ai_artifacts import attach_media_artifact, persist_normalized_ai_content

# Optional services (comment out if not set up)
try:
    from .services.tiktok import upload_to_tiktok
except ImportError:
    upload_to_tiktok = None

try:
    from .services.fb_ads import create_video_ad
except ImportError:
    create_video_ad = None

from .services.stealth_bot import post_to_multiple_groups
from .services.group_queue import get_pending_posts
from .services.account_manager import get_account


def _publish_to_all_platforms(content):
    """
    Shared publish logic used by both full_auto_pipeline and publish_content_task.
    Returns dict of results. Never raises — logs errors per platform.
    """
    results = {}

    # Facebook
    try:
        fb = post_to_facebook(content)
        content.fb_post_id = fb.get("id", "")
        content.fb_post_url = fb.get("url", "")
        results["fb"] = fb
        print(f"FB: post_id={content.fb_post_id}")
    except Exception as e:
        print(f"FB ERROR: {e}")
        results["fb"] = {"error": str(e)}

    # Instagram
    try:
        ig = publish_instagram(content)
        content.ig_post_id = ig.get("id", "")
        content.ig_post_url = ig.get("url", "")
        results["ig"] = ig
        print(f"IG: post_id={content.ig_post_id}")
    except Exception as e:
        print(f"IG ERROR: {e}")
        results["ig"] = {"error": str(e)}

    # YouTube
    try:
        yt = upload_youtube(content)
        content.yt_video_id = yt.get("id", "")
        content.yt_video_url = yt.get("url", "")
        results["yt"] = yt
        print(f"YT: video_id={content.yt_video_id}")
    except Exception as e:
        print(f"YT ERROR: {e}")
        results["yt"] = {"error": str(e)}

    content.save()
    return results


@shared_task
def full_auto_pipeline(auto_id):
    auto = Automobile.objects.get(pk=auto_id)

    try:
        print("FULL PIPELINE START")

        auto.status = "processing"
        auto.save()

        # 1. Generate video
        video_url = generate_slideshow_video(auto)
        if not video_url:
            raise Exception("Video generation failed")

        auto.video = video_url
        auto.save()

        # 2. Generate AI content
        content = generate_content(auto)
        if not content:
            content = auto.contents.last()
        if not content:
            raise Exception("Content generation failed")

        # 3. Publish to all platforms
        print("Publishing to platforms...")
        _publish_to_all_platforms(content)

        # 4. Finalize
        auto.status = "published"
        auto.active_content = content
        auto.save()

        print("FULL PIPELINE DONE")
        return "done"

    except Exception as e:
        print(f"FULL PIPELINE FAILED: {e}")
        auto.status = "failed"
        auto.save()
        return str(e)


@shared_task
def publish_content_task(content_id):
    content = AutomobileContent.objects.get(pk=content_id)
    auto = content.automobile

    print(f"Publishing content: {content.id}")

    try:
        _publish_to_all_platforms(content)

        auto.status = "published"
        auto.active_content = content
        auto.save()

        print("CONTENT PUBLISHED")
        return "done"

    except Exception as e:
        print(f"CONTENT PUBLISH FAILED: {e}")
        return str(e)


@shared_task
def generate_content_task(auto_id):
    auto = Automobile.objects.get(pk=auto_id)
    auto.status = "processing"
    auto.save()

    try:
        content = generate_content(auto)
        if not content:
            auto.status = "failed"
            auto.save(update_fields=["status"])
        else:
            if hasattr(content, "ai_content_json"):
                persist_normalized_ai_content(content, getattr(content, "ai_content_json", {}) or {}, save=False)
                content.save(update_fields=["ai_content_json", "ai_media_json"])
            print(f"Content generated: {content.id}")
    except Exception as e:
        print(f"CONTENT ERROR: {e}")
        auto.status = "failed"
        auto.save(update_fields=["status"])


@shared_task
def regenerate_content_task(auto_id):
    auto = Automobile.objects.get(pk=auto_id)
    try:
        content = generate_content(auto)
        if not content:
            auto.status = "failed"
            auto.save(update_fields=["status"])
        else:
            if hasattr(content, "ai_content_json"):
                persist_normalized_ai_content(content, getattr(content, "ai_content_json", {}) or {}, save=False)
                content.save(update_fields=["ai_content_json", "ai_media_json"])
            print(f"Content regenerated: {content.id}")
    except Exception as e:
        print(f"REGENERATE ERROR: {e}")
        auto.status = "failed"
        auto.save(update_fields=["status"])


@shared_task
def generate_video_task(auto_id):
    auto = Automobile.objects.get(pk=auto_id)
    auto.status = "processing"
    auto.save()

    try:
        result = run_pipeline(auto)

        if result and result.get("video"):
            auto.status = "generated"
        else:
            auto.status = "failed"

    except Exception as e:
        print(f"VIDEO TASK ERROR: {e}")
        auto.status = "failed"

    auto.save()


@shared_task
def generate_slideshow_task(auto_id):
    auto = Automobile.objects.get(pk=auto_id)
    auto.status = "processing"
    auto.save()

    try:
        video_url = generate_slideshow_video(auto)
        if video_url:
            auto.video = video_url
            auto.status = "generated"
        else:
            auto.status = "failed"
    except Exception as e:
        print(f"SLIDESHOW ERROR: {e}")
        auto.status = "failed"

    auto.save()


@shared_task
def generate_automobile_story_image_task(auto_id):
    auto = Automobile.objects.get(pk=auto_id)
    auto.status = "processing"
    auto.save()

    try:
        result = AutoVehicleMediaService.generate_story_image(auto)
        if result and result.get("path"):
            attach_media_artifact(auto, kind="story_image", data=result, save=False)
            # Assuming auto model has a field to store story image path/url
            # For now, just mark as generated. Further integration might be needed.
            auto.status = "generated"
            print(f"Generated story image for Automobile {auto_id}: {result.get('path')}")
        else:
            auto.status = "failed"
    except Exception as e:
        print(f"AUTOMOBILE STORY IMAGE GENERATION ERROR: {e}")
        auto.status = "failed"
    auto.save()


@shared_task
def generate_automobile_product_image_task(auto_id):
    auto = Automobile.objects.get(pk=auto_id)
    auto.status = "processing"
    auto.save()

    try:
        result = AutoVehicleMediaService.generate_product_image(auto)
        if result and result.get("path"):
            attach_media_artifact(auto, kind="product_image", data=result, save=False)
            # Assuming auto model has a field to store product image path/url
            auto.status = "generated"
            print(f"Generated product image for Automobile {auto_id}: {result.get('path')}")
        else:
            auto.status = "failed"
    except Exception as e:
        print(f"AUTOMOBILE PRODUCT IMAGE GENERATION ERROR: {e}")
        auto.status = "failed"
    auto.save()


@shared_task
def generate_automobile_cinematic_video_task(auto_id):
    auto = Automobile.objects.get(pk=auto_id)
    auto.status = "processing"
    auto.save()

    try:
        result = AutoVehicleMediaService.generate_cinematic_video(auto)
        if result and result.get("path"):
            attach_media_artifact(auto, kind="video", data=result, save=False)
            # Assuming auto model has a field to store cinematic video path/url
            auto.status = "generated"
            print(f"Generated cinematic video for Automobile {auto_id}: {result.get('path')}")
        else:
            auto.status = "failed"
    except Exception as e:
        print(f"AUTOMOBILE CINEMATIC VIDEO GENERATION ERROR: {e}")
        auto.status = "failed"
    auto.save()


@shared_task
def post_group_task(auto_id):
    auto = Automobile.objects.get(pk=auto_id)
    result = post_to_multiple_groups(auto)
    print(f"GROUP POST: {result}")


@shared_task
def auto_post_scheduler():
    autos = get_pending_posts(limit=3)

    for i, auto in enumerate(autos):
        try:
            account = get_account(i)
            result = post_to_multiple_groups(auto, storage_state=account)
            print(f"RESULT: {result}")
            auto.status = "published"
            auto.save()
        except Exception as e:
            print(f"Scheduler error: {e}")


@shared_task
def scheduler_worker():
    from django.utils import timezone

    posts = ScheduledPost.objects.filter(
        publish_at__lte=timezone.now(),
        is_published=False
    )

    for p in posts:
        publish_content_task.delay(p.content.id)
        p.is_published = True
        p.save()


# ═══════════════════════════════════════════════════════════════
# 🛒 MARKETPLACE LISTING TASKS
# ═══════════════════════════════════════════════════════════════

@shared_task
def create_marketplace_listing_task(listing_id):
    """
    Celery task to create a Facebook Marketplace vehicle listing.
    Uses Playwright stealth bot.
    """
    from .services.marketplace_bot import post_marketplace_task

    try:
        result = post_marketplace_task(listing_id, headless=True)
        print(f"Marketplace listing result: {result}")
        return result
    except Exception as e:
        print(f"Marketplace task error: {e}")
        from .models_marketplace import MarketplaceListing
        listing = MarketplaceListing.objects.get(pk=listing_id)
        listing.mark_failed(str(e))
        return {"success": False, "error": str(e)}


@shared_task
def marketplace_scheduler_worker():
    """
    Periodic task to process queued Marketplace listings.
    Run via Celery Beat every 10 minutes.
    """
    from .services.marketplace_queue import MarketplaceQueue

    # Get next pending listing
    pending = MarketplaceQueue.get_next_pending(limit=1)

    for listing in pending:
        try:
            # Check rate limit
            account = MarketplaceQueue.get_available_account()
            if not account:
                print("No available accounts for Marketplace listing")
                continue

            # Mark processing and trigger
            listing.mark_processing()
            account.record_usage()

            create_marketplace_listing_task.delay(listing.id)
            print(f"Triggered Marketplace listing {listing.id}")

        except Exception as e:
            print(f"Scheduler error for listing {listing.id}: {e}")
            from .services.marketplace_queue import MarketplaceQueue
            MarketplaceQueue.reschedule_failed(listing, delay_minutes=30)


@shared_task
def sync_marketplace_listings_task():
    """
    Sync published Marketplace listings to check if still active.
    Run daily via Celery Beat.
    """
    from .models_marketplace import MarketplaceListing, MarketplaceListingStatus
    from django.utils import timezone
    from datetime import timedelta

    # Get listings published in last 30 days
    recent = MarketplaceListing.objects.filter(
        status=MarketplaceListingStatus.PUBLISHED,
        published_at__gte=timezone.now() - timedelta(days=30)
    )

    for listing in recent:
        try:
            # In production: scrape or use API to check if listing is still active
            # For now, just update last_checked_at
            listing.last_checked_at = timezone.now()
            listing.save(update_fields=["last_checked_at"])
        except Exception as e:
            print(f"Sync error for listing {listing.id}: {e}")








'''
# 👉 automobile/tasks.py
from celery import shared_task
from .models import Automobile
from .services.ai_content import generate_content
from .services.pipeline import run_pipeline
from .services.youtube import upload_youtube
from .services.facebook import post_to_facebook
from .services.instagram import publish_instagram

# from .services.tiktok import upload_tiktok
from .services.tiktok import upload_to_tiktok
from .services.fb_ads import create_video_ad

from .services.fb_group_bot import post_to_multiple_groups
from .services.group_queue import get_pending_posts
from .services.account_manager import get_account

from .services.video_generator import generate_slideshow_video
from .services.youtube import upload_youtube
from .services.instagram import publish_instagram
from .models import AutomobileContent, ScheduledPost





@shared_task
def full_auto_pipeline(auto_id):
    auto = Automobile.objects.get(pk=auto_id)

    try:
        print("🚀 FULL PIPELINE START")

        auto.status = "processing"
        auto.save()

        # =========================
        # 1. GENERATE VIDEO
        # =========================
        video_url = generate_slideshow_video(auto)

        if not video_url:
            raise Exception("Video failed")

        auto.video = video_url
        auto.save()

        # =========================
        # 2. GENERATE CONTENT
        # =========================
        content = generate_content(auto)

        if not content:
            content = auto.contents.last()

        if not content:
            raise Exception("Content failed")

        # =========================
        # 3. PUBLISH (CONTENT LEVEL)
        # =========================
        print("📡 Publishing...")

        try:
            fb = post_to_facebook(content)
            content.fb_post_id = fb.get("id", "")
            content.fb_post_url = fb.get("url", "")
        except Exception as e:
            print("FB ERROR:", e)

        try:
            ig = publish_instagram(content)
            content.ig_post_id = ig.get("id", "")
            content.ig_post_url = ig.get("url", "")
        except Exception as e:
            print("IG ERROR:", e)

        try:
            yt = upload_youtube(content)
            content.yt_video_id = yt.get("id", "")
            content.yt_video_url = yt.get("url", "")
        except Exception as e:
            print("YT ERROR:", e)

        content.save()

        # =========================
        # FINAL
        # =========================
        auto.status = "published"
        auto.active_content = content
        auto.save()

        print("✅ FULL PIPELINE DONE")

        return "done"

    except Exception as e:
        print("❌ FULL PIPELINE FAILED:", e)

        auto.status = "failed"
        auto.save()

        return str(e)






@shared_task
def generate_slideshow_task(auto_id):
    auto = Automobile.objects.get(pk=auto_id)

    auto.status = "processing"
    auto.save()

    try:
        video_url = generate_slideshow_video(auto)

        if video_url:
            auto.video = video_url
            auto.status = "generated"
        else:
            auto.status = "failed"
    except Exception as e:
        print("SLIDESHOW ERROR:", e)
        auto.status = "failed"

    auto.save()


@shared_task
def generate_content_task(auto_id):
    auto = Automobile.objects.get(pk=auto_id)
    auto.status = "processing"
    auto.save()

    try:
        content = generate_content(auto)
        if not content:
            auto.status = "failed"
            auto.save(update_fields=["status"])
    except Exception as e:
        print("CONTENT ERROR:", e)
        auto.status = "failed"
        auto.save(update_fields=["status"])


@shared_task
def regenerate_content_task(auto_id):
    auto = Automobile.objects.get(pk=auto_id)
    try:
        content = generate_content(auto)
        if not content:
            auto.status = "failed"
            auto.save(update_fields=["status"])
    except Exception as e:
        print("REGENERATE ERROR:", e)
        auto.status = "failed"
        auto.save(update_fields=["status"])


@shared_task
def generate_video_task(auto_id):
    auto = Automobile.objects.get(pk=auto_id)

    auto.status = "processing"
    auto.save()

    # video = run_pipeline(auto)

    # if not auto.video:
    #    print("❌ No video found")
    #    return "No video"

    # if video:
    #    auto.status = "generated"
    # else:
    #    auto.status = "failed"
    result = run_pipeline(auto)
    if result and result.get("video"):
        auto.status = "generated"
    else:
        auto.status = "failed"
    # auto.save()
    auto.save()





@shared_task
def publish_content_task(content_id):
    from .models import AutomobileContent

    content = AutomobileContent.objects.get(pk=content_id)
    auto = content.automobile

    print("🚀 Publishing CONTENT:", content.id)

    try:
        # FB
        try:
            fb = post_to_facebook(content)
            content.fb_post_id = fb.get("id", "")
            content.fb_post_url = fb.get("url", "")
        except Exception as e:
            print("FB ERROR:", e)

        # IG
        try:
            ig = publish_instagram(content)
            content.ig_post_id = ig.get("id", "")
            content.ig_post_url = ig.get("url", "")
        except Exception as e:
            print("IG ERROR:", e)

        # YT
        try:
            yt = upload_youtube(content)
            content.yt_video_id = yt.get("id", "")
            content.yt_video_url = yt.get("url", "")
        except Exception as e:
            print("YT ERROR:", e)

        content.save()

        auto.status = "published"
        auto.active_content = content
        auto.save()

        print("✅ CONTENT PUBLISHED")

        return "done"

    except Exception as e:
        print("❌ CONTENT PUBLISH FAILED:", e)
        return str(e)
    



@shared_task
def post_group_task(auto_id):
    auto = Automobile.objects.get(pk=auto_id)

    result = post_to_multiple_groups(auto)
    print("GROUP POST:", result)




@shared_task
def auto_post_scheduler():
    autos = get_pending_posts(limit=3)

    for i, auto in enumerate(autos):
        try:
            account = get_account(i)

            result = post_to_multiple_groups(
                auto,
                storage_state=account
            )

            print("RESULT:", result)

            auto.status = "published"
            auto.save()

        except Exception as e:
            print("Scheduler error:", e)





@shared_task
def scheduler_worker():
    from django.utils import timezone

    posts = ScheduledPost.objects.filter(
        publish_at__lte=timezone.now(),
        is_published=False
    )

    for p in posts:
        publish_content_task.delay(p.content.id)
        p.is_published = True
        p.save()
'''


