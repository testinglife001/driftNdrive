social_media_manager/tasks/post_publisher.py
from celery import shared_task
from django.utils import timezone


@shared_task
def publish_scheduled_posts():
    """
    Celery worker that publishes scheduled posts.
    """
    from social_media_manager.services.post_service import publish_due_posts

    now = timezone.now()
    publish_due_posts(now)