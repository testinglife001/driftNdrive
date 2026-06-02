# 👉 cars/tasks.py
from celery import shared_task
from django.db import transaction
from django.utils import timezone   
import logging
import random
from time import sleep
from .models import Car, PublishStatus
from .services.ai_content import generate_car_marketing_content
from .services.facebook_publisher import publish_page_photo, publish_page_video
from .services.meta_catalog import sync_car_to_catalog, MetaCatalogError
from .services.facebook import post_to_facebook
from .services.instagram import publish_instagram_image

logger = logging.getLogger(__name__)


# ----------------------------
# AI Marketing Content Task
# ----------------------------
@shared_task(bind=True, max_retries=5, rate_limit="20/m")  # max 20 tasks per minute
def generate_marketing_content_task(self, car_id: int):
    try:
        car = Car.objects.get(pk=car_id)
    except Car.DoesNotExist:
        logger.error(f"Car with ID {car_id} not found.")
        return car_id

    car.mark_processing()

    try:
        content = generate_car_marketing_content(car)

        with transaction.atomic():
            if not content.get("main_post"):
                raise ValueError("AI returned empty content")

            car.generated_post = content.get("main_post", "")
            car.generated_boost_ad = content.get("boost_ad", "")
            car.generated_story_copy = content.get("story_copy", "")
            car.generated_reel_caption = content.get("reel_caption", "")
            car.generated_marketplace_copy = content.get("marketplace_copy", "")
            car.hashtags = content.get("hashtags", [])
            car.mark_generated()

        if not content.get("main_post"):
            raise ValueError("AI returned empty content")

        logger.info(f"AI content generated successfully for car {car_id}")
        return car_id

    except Exception as exc:
        logger.exception(f"Error generating AI content for car {car_id}: {exc}")
        car.mark_failed(str(exc))
        # exponential backoff: 60, 120, 240s
        countdown = 60 * (2 ** self.request.retries)
        raise self.retry(exc=exc, countdown=countdown)


# ----------------------------
# Facebook Publishing Task
# ----------------------------
@shared_task(bind=True, max_retries=5, rate_limit="10/m")  # max 10 posts per minute
def publish_to_facebook_task(self, car_id: int):
    try:
        car = Car.objects.get(pk=car_id)
    except Car.DoesNotExist:
        return car_id

    try:
        if not car.generated_post:
            raise ValueError("AI content must be generated before publishing.")

        post_id = publish_page_photo(car)
        video_id = publish_page_video(car) if car.video_clip else ""

        car.mark_posted(post_id=post_id, video_id=video_id)
        logger.info(f"Published car {car_id} to Facebook. Post ID: {post_id}")
        return car_id

    except Exception as exc:
        logger.exception(f"Facebook publishing failed for car {car_id}: {exc}")
        car.mark_failed(str(exc))
        countdown = 60 * (2 ** self.request.retries)
        raise self.retry(exc=exc, countdown=countdown)



# ----------------------------
# Marketplace Publishing Task
# ----------------------------
@shared_task(bind=True, max_retries=3, rate_limit="5/m")
def publish_marketplace_task(self, car_id: int):
    return car_id



# ----------------------------
# Ad Campaign Task
# ----------------------------
@shared_task(bind=True, max_retries=3, rate_limit="3/m")
def create_ad_campaign_task(self, car_id: int):
    return car_id



# ----------------------------
# Combined Social Publish Task
# ----------------------------
@shared_task(bind=True, max_retries=5, rate_limit="5/m")
def publish_car_task(self, car_id: int):
    try:
        car = Car.objects.get(pk=car_id)
        if not car.generated_post:
            raise ValueError("AI content must be generated before publishing.")

        fb_res = post_to_facebook(car)
        fb_post_id = fb_res.get("id") or fb_res.get("post_id")
        if not fb_post_id:
            raise ValueError(f"Facebook publishing failed: {fb_res}")

        ig_res = publish_instagram_image(car)
        ig_post_id = ig_res.get("id")
        if not ig_post_id:
            raise ValueError(f"Instagram publishing failed: {ig_res}")

        with transaction.atomic():
            car.fb_post_id = fb_post_id
            car.ig_post_id = ig_post_id
            car.publish_status = "posted"
            car.last_error = ""
            car.save(update_fields=[
                "fb_post_id", "ig_post_id", "publish_status", "last_error", "updated_at"
            ])

        logger.info(f"Car {car_id} published. FB: {fb_post_id}, IG: {ig_post_id}")
        return {"facebook": fb_res, "instagram": ig_res}
    except Exception as exc:
        if 'car' in locals():
            car.last_error = str(exc)
            car.publish_status = "failed"
            car.save(update_fields=["last_error", "publish_status", "updated_at"])
        logger.exception(f"Publishing failed for Car {car_id}: {exc}")
        countdown = 60 * (2 ** self.request.retries)
        raise self.retry(exc=exc, countdown=countdown)


# ----------------------------
# Meta Catalog Sync Task (single)
# ----------------------------
@shared_task(bind=True, max_retries=8, rate_limit="5/m")
def sync_catalog_task(self, car_id: int):
    try:
        car = Car.objects.get(pk=car_id)
    except Car.DoesNotExist:
        logger.warning(f"Car {car_id} not found.")
        return car_id

    try:
        catalog_item_id = sync_car_to_catalog(car)
        car.meta_catalog_item_id = catalog_item_id
        car.save(update_fields=["meta_catalog_item_id"])
        logger.info(f"Car {car_id} synced to catalog: {catalog_item_id}")
        return car_id
    except MetaCatalogError as exc:
        msg = str(exc)
        countdown = min(300, 60 * (2 ** self.request.retries)) if "(#80014)" in msg else 60 * (2 ** self.request.retries)
        raise self.retry(exc=exc, countdown=countdown)


# ----------------------------
# Meta Catalog Sync Task (batch)
# ----------------------------
@shared_task(bind=True, max_retries=5)
def sync_multiple_cars_task(self, car_ids):
    for car_id in car_ids:
        try:
            sync_catalog_task.delay(car_id)
        except Exception as exc:
            logger.error(f"Failed to queue sync for Car {car_id}: {exc}")
            continue




'''
# 👉 cars/tasks.py
from celery import shared_task
from django.db import transaction
from django.utils import timezone
import logging
from time import sleep
import random
from .models import Car, PublishStatus
from .services.ai_content import generate_car_marketing_content
from .services.facebook_publisher import publish_page_photo, publish_page_video
from .services.meta_catalog import sync_car_to_catalog, MetaCatalogError
from .services.facebook import post_to_facebook
from .services.instagram import publish_instagram_image




logger = logging.getLogger(__name__)

@shared_task(bind=True, max_retries=3)
def generate_marketing_content_task(self, car_id: int):
    """
    Celery task to generate AI marketing content for a car.
    Returns car_id for chaining.
    """
    try:
        car = Car.objects.get(pk=car_id)
    except Car.DoesNotExist:
        logger.error(f"Car with ID {car_id} not found.")
        return car_id

    car.mark_processing()

    try:
        content = generate_car_marketing_content(car)

        with transaction.atomic():
            car.generated_post = content.get("main_post", "")
            car.generated_boost_ad = content.get("boost_ad", "")
            car.generated_story_copy = content.get("story_copy", "")
            car.generated_reel_caption = content.get("reel_caption", "")
            car.generated_marketplace_copy = content.get("marketplace_copy", "")
            car.hashtags = content.get("hashtags", [])
            car.mark_generated()

        logger.info(f"AI content generated successfully for car {car_id}")
        return car_id

    except Exception as exc:
        logger.exception(f"Error generating AI content for car {car_id}: {exc}")
        car.mark_failed(str(exc))
        raise self.retry(exc=exc, countdown=60)

@shared_task(bind=True, max_retries=3)
def publish_to_facebook_task(self, car_id: int):
    """
    Celery task to publish car content to Facebook Page.
    Returns car_id for chaining.
    """
    try:
        car = Car.objects.get(pk=car_id)
    except Car.DoesNotExist:
        return car_id

    try:
        if not car.generated_post:
            # If called in chain, we might want to wait or retry
            raise ValueError("AI content must be generated before publishing.")

        # Publish photo (main image)
        post_id = publish_page_photo(car)
        
        # Optionally publish video if exists
        video_id = ""
        if car.video_clip:
            video_id = publish_page_video(car)

        car.mark_posted(post_id=post_id, video_id=video_id)
        
        logger.info(f"Published car {car_id} to Facebook. Post ID: {post_id}")
        return car_id

    except Exception as exc:
        logger.exception(f"Facebook publishing failed for car {car_id}: {exc}")
        car.mark_failed(str(exc))
        raise self.retry(exc=exc, countdown=300)

@shared_task(bind=True, max_retries=5)
def sync_catalog_task(self, car_id: int):
    """
    Celery task to sync a Car to the Meta Catalog.
    Retries automatically on MetaCatalogError or rate limit errors.
    """
    try:
        car = Car.objects.get(pk=car_id)
    except Car.DoesNotExist:
        logger.warning(f"Car with ID {car_id} not found.")
        return car_id

    try:
        catalog_item_id = sync_car_to_catalog(car)
        car.meta_catalog_item_id = catalog_item_id
        car.save(update_fields=["meta_catalog_item_id"])
        logger.info(f"Car {car_id} synced to catalog successfully: {catalog_item_id}")
        return car_id

    except MetaCatalogError as exc:
        error_msg = str(exc)
        logger.error(f"Meta Catalog Error for Car {car_id}: {error_msg}")

        # Detect rate limiting and retry with delay
        if "(#80014)" in error_msg:
            countdown = random.randint(60, 300)  # wait 1–5 minutes
            logger.info(f"Rate limit hit. Retrying Car {car_id} after {countdown}s...")
            raise self.retry(exc=exc, countdown=countdown)
        else:
            raise self.retry(exc=exc, countdown=60)

@shared_task(bind=True, max_retries=3)
def publish_marketplace_task(self, car_id: int):
    # Placeholder for marketplace publishing
    return car_id

@shared_task(bind=True, max_retries=3)
def create_ad_campaign_task(self, car_id: int):
    # Placeholder for ad campaign creation
    return car_id


@shared_task(bind=True, max_retries=3)
def publish_car_task(self, car_id):
    try:
        car = Car.objects.get(pk=car_id)

        if not car.generated_post:
            raise Exception("Generate content first")

        # ✅ FACEBOOK
        fb_res = post_to_facebook(car)
        if "error" in fb_res:
            raise Exception(fb_res["error"])

        # IMPORTANT FIX 👇
        fb_post_id = fb_res.get("post_id") or fb_res.get("id")

        # ✅ INSTAGRAM
        ig_res = publish_instagram_image(car)
        if "error" in ig_res:
            raise Exception(ig_res["error"])

        ig_post_id = ig_res.get("id")

        # ✅ SAVE TO DB
        car.fb_post_id = fb_post_id
        car.ig_post_id = ig_post_id
        car.publish_status = "posted"
        car.last_error = ""
        car.save(update_fields=[
            "fb_post_id",
            "ig_post_id",
            "publish_status",
            "last_error",
            "updated_at"
        ])

        return {
            "facebook": fb_res,
            "instagram": ig_res
        }

    except Exception as e:
        car.mark_failed(str(e))
        raise self.retry(exc=e, countdown=600)
'''





'''
from celery import shared_task
from django.db import transaction
from django.utils import timezone
import logging

from .models import Car, PublishStatus
from .services.ai_content import generate_car_marketing_content
from .services.facebook_publisher import publish_page_photo, publish_page_video
from .services.meta_catalog import sync_car_to_catalog
from .services.facebook import post_to_facebook
from .services.instagram import publish_instagram_image
from .services.facebook import post_to_facebook
from .services.instagram import publish_instagram_image




logger = logging.getLogger(__name__)

@shared_task(bind=True, max_retries=3)
def generate_marketing_content_task(self, car_id: int):
    """
    Celery task to generate AI marketing content for a car.
    Returns car_id for chaining.
    """
    try:
        car = Car.objects.get(pk=car_id)
    except Car.DoesNotExist:
        logger.error(f"Car with ID {car_id} not found.")
        return car_id

    car.mark_processing()

    try:
        content = generate_car_marketing_content(car)

        with transaction.atomic():
            car.generated_post = content.get("main_post", "")
            car.generated_boost_ad = content.get("boost_ad", "")
            car.generated_story_copy = content.get("story_copy", "")
            car.generated_reel_caption = content.get("reel_caption", "")
            car.generated_marketplace_copy = content.get("marketplace_copy", "")
            car.hashtags = content.get("hashtags", [])
            car.mark_generated()

        logger.info(f"AI content generated successfully for car {car_id}")
        return car_id

    except Exception as exc:
        logger.exception(f"Error generating AI content for car {car_id}: {exc}")
        car.mark_failed(str(exc))
        raise self.retry(exc=exc, countdown=60)

@shared_task(bind=True, max_retries=3)
def publish_to_facebook_task(self, car_id: int):
    """
    Celery task to publish car content to Facebook Page.
    Returns car_id for chaining.
    """
    try:
        car = Car.objects.get(pk=car_id)
    except Car.DoesNotExist:
        return car_id

    try:
        if not car.generated_post:
            # If called in chain, we might want to wait or retry
            raise ValueError("AI content must be generated before publishing.")

        # Publish photo (main image)
        post_id = publish_page_photo(car)
        
        # Optionally publish video if exists
        video_id = ""
        if car.video_clip:
            video_id = publish_page_video(car)

        car.mark_posted(post_id=post_id, video_id=video_id)
        
        logger.info(f"Published car {car_id} to Facebook. Post ID: {post_id}")
        return car_id

    except Exception as exc:
        logger.exception(f"Facebook publishing failed for car {car_id}: {exc}")
        car.mark_failed(str(exc))
        raise self.retry(exc=exc, countdown=300)

@shared_task(bind=True, max_retries=3)
def sync_catalog_task(self, car_id: int):
    """
    Celery task to sync car to Meta Commerce Catalog.
    Returns car_id for chaining.
    """
    try:
        car = Car.objects.get(pk=car_id)
    except Car.DoesNotExist:
        return car_id

    try:
        catalog_item_id = sync_car_to_catalog(car)
        car.mark_synced(catalog_item_id=catalog_item_id)
        
        logger.info(f"Synced car {car_id} to Meta Catalog. Item ID: {catalog_item_id}")
        return car_id

    except Exception as exc:
        logger.exception(f"Catalog sync failed for car {car_id}: {exc}")
        car.mark_failed(str(exc))
        raise self.retry(exc=exc, countdown=600)

@shared_task(bind=True, max_retries=3)
def publish_marketplace_task(self, car_id: int):
    # Placeholder for marketplace publishing
    return car_id

@shared_task(bind=True, max_retries=3)
def create_ad_campaign_task(self, car_id: int):
    # Placeholder for ad campaign creation
    return car_id


@shared_task(bind=True, max_retries=3)
def publish_car_task(self, car_id):
    try:
        car = Car.objects.get(pk=car_id)

        if not car.generated_post:
            raise Exception("Generate content first")

        # ✅ FACEBOOK
        fb_res = post_to_facebook(car)
        if "error" in fb_res:
            raise Exception(fb_res["error"])

        post_id = fb_res.get("post_id", "")

        # ✅ INSTAGRAM
        ig_res = publish_instagram_image(car)
        if "error" in ig_res:
            raise Exception(ig_res["error"])

        ig_post_id = ig_res.get("id", "")

        # ✅ SAVE
        car.fb_post_id = post_id
        car.ig_post_id = ig_post_id
        car.publish_status = "posted"
        car.last_error = ""
        car.save()

        return {
            "facebook": fb_res,
            "instagram": ig_res
        }

    except Exception as e:
        car.mark_failed(str(e))
        raise self.retry(exc=e, countdown=60)


'''
