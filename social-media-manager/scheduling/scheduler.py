# social_media_manager/scheduling/scheduler.py

from django.utils import timezone
from social_media_manager.models.scheduling import PostSchedule
from social_media_manager.tasks.publishing import publish_scheduled_posts
import pytz
import logging

logger = logging.getLogger(__name__)

class PostScheduler:
    @staticmethod
    def schedule_post(post, scheduled_time, timezone_str='Asia/Dhaka'):
        """
        Schedule a post at a specific datetime with timezone support.
        """
        tz = pytz.timezone(timezone_str)
        local_time = tz.localize(scheduled_time)

        schedule = PostSchedule.objects.create(
            post=post,
            scheduled_time=local_time,
            status="pending"
        )
        logger.info(f"Post {post.id} scheduled for {local_time}")
        return schedule

    @staticmethod
    def publish_due_posts():
        """
        Trigger Celery task to publish due posts immediately.
        """
        publish_scheduled_posts.delay()