# social_media_manager/tasks/media_processing.py

from celery import shared_task
from social_media_manager.models.media import MediaAsset
from social_media_manager.services.media_service import process_video
import logging

logger = logging.getLogger(__name__)

@shared_task(bind=True, name="process_media_assets")
def process_media_assets(self):
    pending_media = MediaAsset.objects.filter(status='pending')
    for media in pending_media:
        try:
            process_video(media.file_url)
            media.status = 'processed'
            media.save()
            logger.info(f"Processed media asset {media.id}")
        except Exception as e:
            logger.error(f"Failed processing media {media.id}: {str(e)}")