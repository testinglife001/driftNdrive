from celery import shared_task
from django.db import transaction
import logging

from .models import Car
from .services.ai_content import generate_car_marketing_content
from .services.facebook_publisher import publish_page_photo, publish_page_video
from .services.meta_catalog import sync_car_to_catalog, MetaCatalogError
from .services.facebook import post_to_facebook
from .services.instagram import publish_instagram_image
from .services.helpers import get_car_image_url

from autovehicle.services.media_generation import AutoVehicleMediaService
from .services.video_generator import create_car_reel
from .services.cinematic_video_builder import build_cinematic_reel
from common.cloudinary_utils import upload_media_to_cloudinary # New Import
from common.ai_artifacts import attach_media_artifact, persist_normalized_ai_content

logger = logging.getLogger(__name__)


def _is_permanent_publish_error(exc: Exception) -> bool:
    msg = str(exc)
    return any(
        token in msg
        for token in (
            "missing_main_image",
            "facebook_not_configured",
            "instagram_not_configured",
            "FACEBOOK_ACCESS_TOKEN is missing",
            "FACEBOOK_PAGE_ID is missing",
            "INSTAGRAM_BUSINESS_ID is missing",
        )
    )


@shared_task(bind=True, max_retries=5, rate_limit="20/m")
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
            persist_normalized_ai_content(car, content, save=False)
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
        countdown = 60 * (2 ** self.request.retries)
        raise self.retry(exc=exc, countdown=countdown)


@shared_task(bind=True, max_retries=5, rate_limit="10/m")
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


@shared_task(bind=True, max_retries=3, rate_limit="5/m")
def publish_marketplace_task(self, car_id: int):
    return car_id


@shared_task(bind=True, max_retries=3, rate_limit="3/m")
def create_ad_campaign_task(self, car_id: int):
    return car_id


@shared_task(bind=True, max_retries=5, rate_limit="5/m")
def publish_car_task(self, car_id: int):
    try:
        car = Car.objects.get(pk=car_id)
        if not car.generated_post:
            raise ValueError("AI content must be generated before publishing.")

        image_url = get_car_image_url(car)
        if not image_url:
            raise ValueError("Car needs either a main_image or image_url before publishing.")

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
            car.save(update_fields=["fb_post_id", "ig_post_id", "publish_status", "last_error", "updated_at"])

        logger.info(f"Car {car_id} published. FB: {fb_post_id}, IG: {ig_post_id}")
        return {"facebook": fb_res, "instagram": ig_res}
    except Exception as exc:
        if "car" in locals():
            car.last_error = str(exc)
            car.publish_status = "failed"
            car.save(update_fields=["last_error", "publish_status", "updated_at"])
        logger.exception(f"Publishing failed for Car {car_id}: {exc}")
        if _is_permanent_publish_error(exc):
            return {"error": str(exc), "retry": False}
        countdown = 60 * (2 ** self.request.retries)
        raise self.retry(exc=exc, countdown=countdown)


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


@shared_task(bind=True, max_retries=8, rate_limit="5/m")
def sync_multiple_cars_task(self, car_ids):
    for car_id in car_ids:
        try:
            sync_catalog_task.delay(car_id)
        except Exception as exc:
            logger.error(f"Failed to queue sync for Car {car_id}: {exc}")
            continue

@shared_task
def generate_car_story_image_task(car_id):
    car = Car.objects.get(pk=car_id)
    car.mark_processing()

    try:
        result = AutoVehicleMediaService.generate_story_image(car)
        if result and result.get("url"):
            attach_media_artifact(car, kind="story_image", data=result, save=False)
            car.generated_story_image_url = result["url"]
            car.mark_generated()
            logger.info(f"Generated story image for Car {car_id}: {result.get('url')}")
        else:
            car.mark_failed("Story image generation failed or returned no URL.")
    except Exception as e:
        logger.exception(f"CAR STORY IMAGE GENERATION ERROR for Car {car_id}: {e}")
        car.mark_failed(f"Story image generation failed: {e}")
    car.save()


@shared_task
def generate_car_product_image_task(car_id):
    car = Car.objects.get(pk=car_id)
    car.mark_processing()

    try:
        result = AutoVehicleMediaService.generate_product_image(car)
        if result and result.get("url"):
            attach_media_artifact(car, kind="product_image", data=result, save=False)
            car.generated_product_image_url = result["url"]
            car.mark_generated()
            logger.info(f"Generated product image for Car {car_id}: {result.get('url')}")
        else:
            car.mark_failed("Product image generation failed or returned no URL.")
    except Exception as e:
        logger.exception(f"CAR PRODUCT IMAGE GENERATION ERROR for Car {car_id}: {e}")
        car.mark_failed(f"Product image generation failed: {e}")
    car.save()


@shared_task
def generate_car_cinematic_video_task(car_id):
    from django.conf import settings
    import os

    car = Car.objects.get(pk=car_id)
    car.mark_processing()

    try:
        temp_output_dir = os.path.join(settings.MEDIA_ROOT, "temp_car_videos")
        os.makedirs(temp_output_dir, exist_ok=True)
        temp_output_path = os.path.join(temp_output_dir, f"car_{car_id}_cinematic.mp4")

        result = AutoVehicleMediaService.generate_cinematic_video(car, output_path=temp_output_path)

        if result and result.get("url"):
            attach_media_artifact(car, kind="video", data=result, save=False)
            car.generated_cinematic_video_url = result["url"]
            car.mark_generated()
            logger.info(f"Generated cinematic video for Car {car_id}: {result.get('url')}")
        elif result and result.get("path") and os.path.exists(result["path"]):
            cloudinary_url = upload_media_to_cloudinary(result["path"], resource_type="video", folder="dhakawheels/cinematic_videos")
            if cloudinary_url:
                car.generated_cinematic_video_url = cloudinary_url
                car.mark_generated()
                logger.info(f"Generated and uploaded cinematic video for Car {car_id}: {cloudinary_url}")
            else:
                car.mark_failed("Cloudinary upload failed for cinematic video.")
            os.remove(result["path"])
        else:
            car.mark_failed("Cinematic video generation failed or returned no URL/path.")
    except Exception as e:
        logger.exception(f"CAR CINEMATIC VIDEO GENERATION ERROR for Car {car_id}: {e}")
        car.mark_failed(f"Cinematic video generation failed: {e}")
    car.save()


@shared_task
def generate_car_reel_task(car_id):
    from django.conf import settings
    import os

    car = Car.objects.get(pk=car_id)
    car.mark_processing()

    try:
        image_urls = []
        if car.main_image and hasattr(car.main_image, 'url'):
            image_urls.append(car.main_image.url)
        if car.image_url:
            image_urls.append(car.image_url)

        temp_output_dir = os.path.join(settings.MEDIA_ROOT, "temp_car_reels")
        os.makedirs(temp_output_dir, exist_ok=True)
        temp_video_path = os.path.join(temp_output_dir, f"car_{car_id}_reel.mp4")

        returned_path = create_car_reel(image_urls, temp_video_path)

        if returned_path and os.path.exists(returned_path):
            attach_media_artifact(car, kind="reel", data={"path": returned_path, "image_urls": image_urls}, save=False)
            cloudinary_url = upload_media_to_cloudinary(returned_path, resource_type="video", folder="dhakawheels/reels")
            if cloudinary_url:
                car.video_clip = cloudinary_url
                car.mark_generated()
                logger.info(f"Generated reel for Car {car_id}: {cloudinary_url}")
            else:
                car.mark_failed("Cloudinary upload failed for reel.")
            os.remove(returned_path)
        else:
            car.mark_failed("Reel generation failed or returned no path.")
    except Exception as e:
        logger.exception(f"CAR REEL GENERATION ERROR for Car {car_id}: {e}")
        car.mark_failed(f"Reel generation failed: {e}")
    car.save()


@shared_task
def generate_car_built_cinematic_reel_task(car_id, hook_texts=None, music_path=None):
    from django.conf import settings
    import os

    car = Car.objects.get(pk=car_id)
    car.mark_processing()

    try:
        image_urls = []
        if car.main_image and hasattr(car.main_image, 'url'):
            image_urls.append(car.main_image.url)
        if car.image_url:
            image_urls.append(car.image_url)

        hook_texts = hook_texts or []
        # For music_path, it would ideally be fetched from a default location or passed in
        # For demonstration, assume a default music file exists or is handled by build_cinematic_reel's internal logic
        if not music_path:
            # Placeholder for music_path if not provided by the calling task
            # In a real scenario, you'd have a default or fetch from Car object
            music_path = os.path.join(settings.BASE_DIR, "static/audio/default_cinematic_music.mp3")
            if not os.path.exists(music_path):
                logger.warning("Default cinematic music not found at %s. Cinematic reel might generate without music.", music_path)
                music_path = None # Ensure it's None if not found, to allow build_cinematic_reel to handle it

        temp_output_dir = os.path.join(settings.MEDIA_ROOT, "temp_car_cinematic_reels")
        os.makedirs(temp_output_dir, exist_ok=True)
        temp_video_path = os.path.join(temp_output_dir, f"car_{car_id}_built_cinematic_reel.mp4")

        returned_path = build_cinematic_reel(image_urls, hook_texts, music_path, temp_video_path)

        if returned_path and os.path.exists(returned_path):
            attach_media_artifact(car, kind="reel", data={"path": returned_path, "image_urls": image_urls, "hooks": hook_texts or []}, save=False)
            cloudinary_url = upload_media_to_cloudinary(returned_path, resource_type="video", folder="dhakawheels/cinematic_reels")
            if cloudinary_url:
                car.generated_cinematic_video_url = cloudinary_url
                car.mark_generated()
                logger.info(f"Generated built cinematic reel for Car {car_id}: {cloudinary_url}")
            else:
                car.mark_failed("Cloudinary upload failed for built cinematic reel.")
            os.remove(returned_path)
        else:
            car.mark_failed("Built cinematic reel generation failed or returned no path.")
    except Exception as e:
        logger.exception(f"CAR BUILT CINEMATIC REEL GENERATION ERROR for Car {car_id}: {e}")
        car.mark_failed(f"Built cinematic reel generation failed: {e}")
    car.save()
