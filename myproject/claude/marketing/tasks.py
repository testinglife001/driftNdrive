# marketing/tasks.py
"""
Car Earth — Celery Tasks

Workflow per content type:
  Generate Draft  → status="draft"   (review in admin)
  Publish         → status="posted"  (click ▶ after review)
  Regen+Publish   → new slug version, immediately published

All slug versions increment automatically:
  toyota-harrier-2021-post-00  →  toyota-harrier-2021-post-01  …
"""

import logging
import cloudinary.uploader
from celery import shared_task
from django.utils import timezone

from .models import (
    Product, GeneratedPost, FacebookPage, PostImage,
    FacebookStory, FacebookReel, BannerVideo,
    AdCampaign, AdAccount, FacebookCatalog,
    CatalogListing, GroupPostQueue,
)
from .services.ai_service       import AIService
from .services.facebook_service import FacebookService
from .services.stories_service  import StoriesService
from .services.reels_service    import ReelsService
from .services.catalog_service  import CatalogService
from .services.groups_service   import GroupsService
from .services.banner_service   import BannerVideoService

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────────────────────
# Shared helpers
# ─────────────────────────────────────────────────────────────────────────────

def _write_ai_data(post, d: dict):
    post.caption               = d.get("caption","")
    post.short_ad              = d.get("short_ad","")
    post.hashtags              = d.get("hashtags","")
    post.seo_keywords          = d.get("seo_keywords","")
    post.cta                   = d.get("cta","")
    post.emojis                = d.get("emojis","")
    post.emotion_trigger_words = d.get("emotion_trigger_words","")
    post.audience_focus        = d.get("audience_focus","")


def _images_with_alt(post) -> list:
    """Collect image dicts [{url, alt_text}] using effective_url."""
    imgs = list(post.images.all())
    if imgs:
        return [{"url": i.effective_url, "alt_text": i.alt_text or ""}
                for i in imgs if i.effective_url]
    return [{"url": i.effective_url, "alt_text": i.alt_text or ""}
            for i in post.product.images.all() if i.effective_url]


def _pages(obj) -> list:
    if hasattr(obj,"facebook_pages") and obj.facebook_pages.filter(active=True).exists():
        pages = obj.facebook_pages.filter(active=True)
    elif hasattr(obj,"facebook_page") and obj.facebook_page and obj.facebook_page.active:
        pages = [obj.facebook_page]
    else:
        pages = FacebookPage.objects.filter(active=True)
    return [{"page_id": p.page_id, "access_token": p.access_token} for p in pages]


def _next_version(model_class, product) -> int:
    last = model_class.objects.filter(product=product).order_by("-version").values_list("version",flat=True).first()
    return 0 if last is None else last + 1


def _apply(obj, results: list, id_field="facebook_post_id"):
    for r in results:
        if "id" in r:
            setattr(obj, id_field, r["id"])
            obj.status = "posted"
            obj.save()
            return
    obj.status = "failed"
    obj.save()


# ─────────────────────────────────────────────────────────────────────────────
# REVIEW GENERATION
# ─────────────────────────────────────────────────────────────────────────────

@shared_task
def generate_review(product_id: int) -> str:
    product = Product.objects.get(id=product_id)
    text    = AIService.generate_review_text(product)
    product.review_text = text
    product.save(update_fields=["review_text"])
    return text


# ─────────────────────────────────────────────────────────────────────────────
# IMAGE ALT TEXT
# ─────────────────────────────────────────────────────────────────────────────

@shared_task
def generate_alt_text_for_product(product_id: int) -> int:
    product = Product.objects.get(id=product_id)
    return AIService.generate_alt_text_for_all_images(product)


# ─────────────────────────────────────────────────────────────────────────────
# PAGE POSTS
# ─────────────────────────────────────────────────────────────────────────────

@shared_task(bind=True, max_retries=3)
def generate_post_only(self, post_id: int):
    """Generate AI content → status='ready'. Admin reviews then publishes."""
    try:
        post = GeneratedPost.objects.get(id=post_id)
        post.status = "processing"; post.save(update_fields=["status"])
        _write_ai_data(post, AIService.generate_post_from_product(post.product))
        post.status = "ready"; post.save()
    except Exception as exc:
        GeneratedPost.objects.filter(id=post_id).update(status="failed")
        raise self.retry(exc=exc, countdown=30)


@shared_task(bind=True, max_retries=3)
def generate_and_publish_post(self, post_id: int):
    """Generate AI content AND publish immediately (skip review)."""
    try:
        post = GeneratedPost.objects.get(id=post_id)
        post.status = "processing"; post.save(update_fields=["status"])
        _write_ai_data(post, AIService.generate_post_from_product(post.product))
        post.save()
        results = FacebookService.publish_post(
            message     = f"{post.caption}\n\n{post.hashtags or ''}".strip(),
            image_data  = _images_with_alt(post),
            page_tokens = _pages(post),
        )
        _apply(post, results, "facebook_post_id")
    except Exception as exc:
        GeneratedPost.objects.filter(id=post_id).update(status="failed")
        raise self.retry(exc=exc, countdown=30)


@shared_task(bind=True, max_retries=3)
def publish_post_to_facebook(self, post_id: int):
    """Publish an already-generated (ready) post."""
    try:
        post = GeneratedPost.objects.get(id=post_id)
        if not post.caption:
            generate_and_publish_post.delay(post_id); return
        results = FacebookService.publish_post(
            message     = f"{post.caption}\n\n{post.hashtags or ''}".strip(),
            image_data  = _images_with_alt(post),
            page_tokens = _pages(post),
        )
        _apply(post, results, "facebook_post_id")
    except Exception as exc:
        GeneratedPost.objects.filter(id=post_id).update(status="failed")
        raise self.retry(exc=exc, countdown=30)


@shared_task
def regenerate_post_new_version(product_id: int, publish: bool = False) -> int:
    """Create version+1 GeneratedPost. publish=True → publish immediately."""
    product = Product.objects.get(id=product_id)
    v       = _next_version(GeneratedPost, product)
    post    = GeneratedPost.objects.create(product=product, status="draft", version=v)
    # Inherit pages from previous version
    prev = GeneratedPost.objects.filter(product=product, version=v-1).first()
    if prev and prev.facebook_pages.exists():
        post.facebook_pages.set(prev.facebook_pages.all())
    if publish:
        generate_and_publish_post.delay(post.id)
    else:
        generate_post_only.delay(post.id)
    return post.id


# ─────────────────────────────────────────────────────────────────────────────
# STORIES
# ─────────────────────────────────────────────────────────────────────────────

@shared_task
def generate_story_draft(product_id: int, page_id: int = None) -> int:
    """Generate story caption → draft. Admin reviews, then clicks ▶ Publish."""
    product   = Product.objects.get(id=product_id)
    page      = (FacebookPage.objects.get(id=page_id) if page_id
                 else FacebookPage.objects.filter(active=True).first())
    media_url = product.image_url or ""
    if not media_url and product.images.exists():
        media_url = product.images.first().effective_url

    v       = _next_version(FacebookStory, product)
    caption = AIService.generate_story_caption(product, "photo")
    story   = FacebookStory.objects.create(
        product=product, facebook_page=page, story_type="photo",
        media_url=media_url, caption=caption, status="draft", version=v,
    )
    return story.id


@shared_task(bind=True, max_retries=2)
def publish_facebook_story(self, story_id: int):
    try:
        story = FacebookStory.objects.get(id=story_id)
        StoriesService.publish_story(story)
    except FacebookStory.DoesNotExist:
        logger.warning("[tasks] Story %d not found", story_id)
    except Exception as exc:
        FacebookStory.objects.filter(id=story_id).update(status="failed")
        raise self.retry(exc=exc, countdown=30)


@shared_task
def regenerate_story_new_version(product_id: int, publish: bool = False) -> int:
    product   = Product.objects.get(id=product_id)
    page      = FacebookPage.objects.filter(active=True).first()
    media_url = product.image_url or ""
    if not media_url and product.images.exists():
        media_url = product.images.first().effective_url
    v       = _next_version(FacebookStory, product)
    caption = AIService.generate_story_caption(product, "photo")
    story   = FacebookStory.objects.create(
        product=product, facebook_page=page, story_type="photo",
        media_url=media_url, caption=caption, status="draft", version=v,
    )
    if publish:
        publish_facebook_story.delay(story.id)
    return story.id


# ─────────────────────────────────────────────────────────────────────────────
# REELS
# ─────────────────────────────────────────────────────────────────────────────

@shared_task
def generate_reel_draft(product_id: int, video_url: str = "", page_id: int = None) -> int:
    product = Product.objects.get(id=product_id)
    page    = (FacebookPage.objects.get(id=page_id) if page_id
               else FacebookPage.objects.filter(active=True).first())
    if not video_url:
        video_url = product.image_url or ""
        if not video_url and product.images.exists():
            video_url = product.images.first().effective_url
    v    = _next_version(FacebookReel, product)
    desc = AIService.generate_reel_description(product)
    reel = FacebookReel.objects.create(
        product=product, facebook_page=page, video_url=video_url or "",
        description=desc, status="draft", version=v,
    )
    return reel.id


@shared_task(bind=True, max_retries=2)
def publish_facebook_reel(self, reel_id: int):
    try:
        reel = FacebookReel.objects.get(id=reel_id)
        ReelsService.publish_reel(reel)
    except FacebookReel.DoesNotExist:
        logger.warning("[tasks] Reel %d not found", reel_id)
    except Exception as exc:
        FacebookReel.objects.filter(id=reel_id).update(status="failed")
        raise self.retry(exc=exc, countdown=60)


@shared_task
def regenerate_reel_new_version(product_id: int, video_url: str = "", publish: bool = False) -> int:
    product = Product.objects.get(id=product_id)
    page    = FacebookPage.objects.filter(active=True).first()
    if not video_url:
        video_url = product.image_url or ""
        if not video_url and product.images.exists():
            video_url = product.images.first().effective_url
    v    = _next_version(FacebookReel, product)
    desc = AIService.generate_reel_description(product)
    reel = FacebookReel.objects.create(
        product=product, facebook_page=page, video_url=video_url or "",
        description=desc, status="draft", version=v,
    )
    if publish:
        publish_facebook_reel.delay(reel.id)
    return reel.id


# ─────────────────────────────────────────────────────────────────────────────
# BANNER VIDEO / IMAGE
# ─────────────────────────────────────────────────────────────────────────────

@shared_task(bind=True, max_retries=2)
def generate_banner_video(self, product_id: int, page_id: int = None) -> int:
    """Generate animated GIF banner, upload to Cloudinary, save as draft."""
    try:
        product = Product.objects.get(id=product_id)
        page    = (FacebookPage.objects.get(id=page_id) if page_id
                   else FacebookPage.objects.filter(active=True).first())

        # Ensure review text exists (used in Frame 3)
        if not product.review_text:
            product.review_text = AIService.generate_review_text(product)
            product.save(update_fields=["review_text"])

        gif_io = BannerVideoService.generate_video(product)
        if not gif_io:
            return None

        upload_result = cloudinary.uploader.upload(
            gif_io, folder="car_earth/banners", resource_type="image",
            public_id=f"banner-{product.slug}-v{_next_version(BannerVideo, product)}",
        )
        video_url = upload_result.get("secure_url","")

        caption   = (
            f"✨ {product.display_name}\n\n"
            f"Expert Opinion: {product.review_text}\n\n"
            f"💰 ৳{product.price} BDT\n"
            f"📞 01617-063739 | Car Earth, Baridhara, Dhaka\n\n"
            f"#CarEarth #JapanImport #DhakaCars"
        )
        v = _next_version(BannerVideo, product)
        banner = BannerVideo.objects.create(
            product=product, facebook_page=page,
            video_url=video_url, caption=caption,
            status="draft", version=v,
        )
        return banner.id
    except Exception as exc:
        logger.exception("[generate_banner_video] Failed: %s", exc)
        raise self.retry(exc=exc, countdown=30)


@shared_task(bind=True, max_retries=2)
def publish_banner_video(self, banner_id: int):
    """Publish a reviewed BannerVideo to Facebook feed."""
    try:
        banner = BannerVideo.objects.get(id=banner_id)
        if not banner.video_url:
            banner.status = "failed"; banner.error_message = "No video_url"
            banner.save(); return

        results = FacebookService.publish_post(
            message     = banner.caption,
            image_data  = [{"url": banner.video_url, "alt_text": banner.product.display_name}],
            page_tokens = [{"page_id": banner.facebook_page.page_id,
                            "access_token": banner.facebook_page.access_token}],
        )
        _apply(banner, results, "fb_post_id")
    except BannerVideo.DoesNotExist:
        logger.warning("[tasks] Banner %d not found", banner_id)
    except Exception as exc:
        BannerVideo.objects.filter(id=banner_id).update(status="failed")
        raise self.retry(exc=exc, countdown=30)


# ─────────────────────────────────────────────────────────────────────────────
# ADS
# ─────────────────────────────────────────────────────────────────────────────

@shared_task(bind=True, max_retries=2)
def create_facebook_ad(self, ad_campaign_id: int):
    """Create a full ad campaign in Meta Ads Manager. Starts PAUSED."""
    try:
        from .services.ads_service import AdsService
        campaign = AdCampaign.objects.get(id=ad_campaign_id)
        AdsService.create_campaign(campaign)
    except AdCampaign.DoesNotExist:
        logger.warning("[tasks] AdCampaign %d not found", ad_campaign_id)
    except Exception as exc:
        AdCampaign.objects.filter(id=ad_campaign_id).update(status="failed")
        raise self.retry(exc=exc, countdown=60)


@shared_task
def create_ad_for_product(product_id: int, ad_account_id: int,
                           objective: str = "OUTCOME_ENGAGEMENT") -> int:
    product    = Product.objects.get(id=product_id)
    ad_account = AdAccount.objects.get(id=ad_account_id)
    v          = _next_version(AdCampaign, product)
    campaign   = AdCampaign.objects.create(
        product=product, ad_account=ad_account,
        objective=objective, version=v,
    )
    create_facebook_ad.delay(campaign.id)
    return campaign.id


# ─────────────────────────────────────────────────────────────────────────────
# CATALOG
# ─────────────────────────────────────────────────────────────────────────────

@shared_task(bind=True, max_retries=3)
def sync_catalog_listing(self, listing_id: int):
    try:
        listing = CatalogListing.objects.get(id=listing_id)
        CatalogService.sync_listing(listing)
    except CatalogListing.DoesNotExist:
        logger.warning("[tasks] Listing %d not found", listing_id)
    except Exception as exc:
        CatalogListing.objects.filter(id=listing_id).update(status="failed")
        raise self.retry(exc=exc, countdown=30)


@shared_task
def sync_all_catalog_listings():
    return CatalogService.sync_all_pending()


@shared_task
def create_catalog_listing_for_product(product_id: int, catalog_id: int) -> int:
    product = Product.objects.get(id=product_id)
    catalog = FacebookCatalog.objects.get(id=catalog_id)
    v       = _next_version(CatalogListing, product)
    listing = CatalogListing.objects.create(product=product, catalog=catalog, version=v)
    sync_catalog_listing.delay(listing.id)
    return listing.id


# ─────────────────────────────────────────────────────────────────────────────
# GROUPS
# ─────────────────────────────────────────────────────────────────────────────

@shared_task(bind=True, max_retries=2)
def queue_groups_for_product(self, product_id: int, generated_post_id: int = None):
    try:
        product = Product.objects.get(id=product_id)
        gp      = (GeneratedPost.objects.filter(id=generated_post_id).first()
                   if generated_post_id else None)
        queued  = GroupsService.queue_product_for_groups(product, generated_post=gp)
        logger.info("[tasks] %d group posts queued for %s", len(queued), product)
        return len(queued)
    except Exception as exc:
        raise self.retry(exc=exc, countdown=30)


# ─────────────────────────────────────────────────────────────────────────────
# MASTER — full draft generation pipeline for one product
# ─────────────────────────────────────────────────────────────────────────────

@shared_task
def full_content_blast(product_id: int, options: dict = None):
    """
    Kick off every content type as DRAFTS for a product.

    options = {
        "page_post":    True,
        "story":        True,
        "reel":         True,
        "banner":       True,
        "queue_groups": True,
        "sync_catalog": False,
        "catalog_id":   None,
        "page_id":      None,
    }
    Everything lands as status='draft'. Open admin → review → click ▶ Publish.
    """
    opts = options or {}
    product = Product.objects.get(id=product_id)

    # Always generate review text first (used in banners + group posts)
    if not product.review_text:
        product.review_text = AIService.generate_review_text(product)
        product.save(update_fields=["review_text"])

    if opts.get("page_post", True):
        v    = _next_version(GeneratedPost, product)
        post = GeneratedPost.objects.create(product=product, status="draft", version=v)
        generate_post_only.delay(post.id)

    if opts.get("story", True):
        generate_story_draft.delay(product_id, opts.get("page_id"))

    if opts.get("reel", True):
        generate_reel_draft.delay(product_id, "", opts.get("page_id"))

    if opts.get("banner", True):
        generate_banner_video.delay(product_id, opts.get("page_id"))

    if opts.get("queue_groups", True):
        queue_groups_for_product.delay(product_id)

    if opts.get("sync_catalog", False):
        cat_id = opts.get("catalog_id")
        if not cat_id:
            cat = FacebookCatalog.objects.filter(active=True).first()
            cat_id = cat.id if cat else None
        if cat_id:
            create_catalog_listing_for_product.delay(product_id, cat_id)

    return True
