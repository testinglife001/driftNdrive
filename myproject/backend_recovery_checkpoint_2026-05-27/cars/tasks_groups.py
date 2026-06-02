"""
Celery tasks for FB Group Post Automation in the cars app.
"""
from celery import shared_task
from django.utils import timezone
from datetime import timedelta
import logging

from .models import Car
from .models_groups import CarGroupPost, FbGroup, PostStatus, GroupHealthStatus
from .services.group_draft_service import DraftQueueBuilder, DraftAssistantAPI
from .services.group_health_monitor import GroupHealthMonitor
from .services.account_manager import AccountManager
from .services.fb_group_bot import FBGroupBotManager

logger = logging.getLogger(__name__)


@shared_task
def build_daily_group_queue_task(car_id, max_groups=8):
    """
    Build daily posting queue for a car.
    Creates CarGroupPost records with unique caption variations.
    """
    try:
        car = Car.objects.get(pk=car_id)

        if not car.generated_post:
            logger.error(f"Car {car_id} has no AI-generated content")
            return {"error": "No AI content"}

        post_ids = DraftQueueBuilder.build_daily_queue(car, max_groups=max_groups)

        logger.info(f"Built queue for car {car_id}: {len(post_ids)} drafts created")
        return {
            "success": True,
            "car_id": car_id,
            "drafts_created": len(post_ids),
            "draft_ids": post_ids,
        }

    except Car.DoesNotExist:
        logger.error(f"Car {car_id} not found")
        return {"error": "Car not found"}
    except Exception as e:
        logger.error(f"Error building queue: {e}")
        return {"error": str(e)}


@shared_task
def check_group_health_task():
    """
    Daily health check for all groups.
    Auto-disables dead groups and logs compliance events.
    """
    try:
        result = GroupHealthMonitor.check_all_groups()
        logger.info(f"Health check complete: {result}")
        return result
    except Exception as e:
        logger.error(f"Error in health check: {e}")
        return {"error": str(e)}


@shared_task
def process_scheduled_posts_task():
    """
    Process scheduled posts that are ready.
    Can be run periodically to auto-post via bot (if configured).
    """
    try:
        now = timezone.now()

        # Find drafts ready for processing
        drafts = CarGroupPost.objects.filter(
            status__in=[PostStatus.SCHEDULED, PostStatus.ASSIST_READY],
            scheduled_at__lte=now,
        ).select_related("group", "car")[:5]  # Process max 5 at a time

        processed = 0
        for draft in drafts:
            # Check if we should use bot or wait for extension
            use_bot = getattr(draft.car, "use_stealth_bot", False)

            if use_bot:
                # Process via stealth bot
                FBGroupBotManager.process_draft_sync(draft.id)
                processed += 1
            else:
                # Mark as assist_ready for extension
                draft.status = PostStatus.ASSIST_READY
                draft.attempted_at = now
                draft.save(update_fields=["status", "attempted_at"])
                processed += 1

        logger.info(f"Processed {processed} scheduled posts")
        return {"processed": processed}

    except Exception as e:
        logger.error(f"Error processing scheduled posts: {e}")
        return {"error": str(e)}


@shared_task
def release_quarantined_accounts_task():
    """
    Release accounts from quarantine if their time has expired.
    """
    try:
        released = AccountManager.release_account_from_quarantine()
        if released:
            logger.info(f"Released {released} accounts from quarantine")
        return {"released": released}
    except Exception as e:
        logger.error(f"Error releasing accounts: {e}")
        return {"error": str(e)}


@shared_task
def generate_ab_test_variants_task(car_id, variant_count=3):
    """
    Generate A/B test caption variants for a car.
    """
    try:
        car = Car.objects.get(pk=car_id)

        if not car.generated_post:
            return {"error": "No AI content"}

        from .services.group_draft_service import CaptionVariator
        variations = CaptionVariator.generate_variations(
            car.generated_post,
            car.hashtags or [],
            count=variant_count,
        )

        logger.info(f"Generated {len(variations)} variants for car {car_id}")
        return {
            "success": True,
            "car_id": car_id,
            "variants": variations,
        }

    except Car.DoesNotExist:
        return {"error": "Car not found"}
    except Exception as e:
        logger.error(f"Error generating variants: {e}")
        return {"error": str(e)}


@shared_task
def cleanup_old_drafts_task(days=30):
    """
    Clean up old draft records to keep DB lean.
    """
    try:
        cutoff = timezone.now() - timedelta(days=days)
        old_drafts = CarGroupPost.objects.filter(
            created_at__lt=cutoff,
            status__in=[PostStatus.SKIPPED, PostStatus.FAILED],
        )
        count = old_drafts.count()
        old_drafts.delete()

        logger.info(f"Cleaned up {count} old drafts")
        return {"deleted": count}
    except Exception as e:
        logger.error(f"Error cleaning up drafts: {e}")
        return {"error": str(e)}


@shared_task
def auto_build_queues_for_ready_cars_task():
    """
    Automatically build queues for cars that have AI content but no drafts.
    """
    try:
        # Find cars with content but no recent drafts
        cars = Car.objects.filter(
            publish_status="generated",
            generated_post__isnull=False,
        ).exclude(
            group_posts__created_at__gte=timezone.now() - timedelta(days=1),
        ).distinct()[:10]

        created = 0
        for car in cars:
            result = build_daily_group_queue_task.delay(car.id, max_groups=5)
            created += 1

        logger.info(f"Auto-built queues for {created} cars")
        return {"cars_queued": created}
    except Exception as e:
        logger.error(f"Error auto-building queues: {e}")
        return {"error": str(e)}

