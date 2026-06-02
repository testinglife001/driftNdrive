# social_media_manager/tasks/publishing.py

from celery import shared_task
from django.utils import timezone
from social_media_manager.models.scheduling import PostSchedule
from social_media_manager.services.publish_service import publish_to_platforms
import logging

logger = logging.getLogger(__name__)

@shared_task(bind=True, name="publish_scheduled_posts")
def publish_scheduled_posts(self):
    now = timezone.now()
    pending_schedules = PostSchedule.objects.filter(
        scheduled_time__lte=now,
        status="pending"
    )
    for schedule in pending_schedules:
        try:
            publish_to_platforms(schedule.post)
            schedule.status = "published"
            schedule.published_at = now
            schedule.save()
            logger.info(f"Published post {schedule.post.id} successfully")
        except Exception as e:
            logger.error(f"Failed to publish post {schedule.post.id}: {str(e)}")