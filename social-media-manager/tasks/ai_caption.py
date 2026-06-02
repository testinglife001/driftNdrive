# social_media_manager/tasks/ai_caption.py

from celery import shared_task
from social_media_manager.models.content import SocialPost
from social_media_manager.services.ai_service import generate_caption
import logging

logger = logging.getLogger(__name__)

@shared_task(bind=True, name="generate_ai_captions")
def generate_ai_captions(self):
    posts = SocialPost.objects.filter(caption__isnull=True, status='draft')
    for post in posts:
        try:
            caption = generate_caption(post.content)
            post.caption = caption
            post.save()
            logger.info(f"Generated caption for post {post.id}")
        except Exception as e:
            logger.error(f"Failed to generate caption for post {post.id}: {str(e)}")