# social_media_manager/tasks/engagement.py

from celery import shared_task
from social_media_manager.models.analytics import EngagementMetric
from social_media_manager.connectors import social_connector
import logging

logger = logging.getLogger(__name__)

@shared_task(bind=True, name="sync_engagement_metrics")
def sync_engagement_metrics(self):
    accounts = social_connector.get_connected_accounts()
    for account in accounts:
        try:
            metrics = social_connector.fetch_engagement(account)
            for m in metrics:
                EngagementMetric.objects.update_or_create(
                    post_id=m['post_id'],
                    defaults={
                        'likes': m['likes'],
                        'comments': m['comments'],
                        'shares': m['shares'],
                        'views': m.get('views', 0),
                        'retrieved_at': m['retrieved_at']
                    }
                )
            logger.info(f"Synced engagement metrics for account {account.id}")
        except Exception as e:
            logger.error(f"Failed to sync engagement for account {account.id}: {str(e)}")