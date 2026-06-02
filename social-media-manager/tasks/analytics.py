# social_media_manager/tasks/analytics.py

from celery import shared_task
from social_media_manager.models.analytics import PostPerformance, EngagementMetric
import logging

logger = logging.getLogger(__name__)

@shared_task(bind=True, name="aggregate_post_performance")
def aggregate_post_performance(self):
    posts = EngagementMetric.objects.values('post_id').distinct()
    for p in posts:
        try:
            metrics = EngagementMetric.objects.filter(post_id=p['post_id'])
            total_likes = sum(m.likes for m in metrics)
            total_comments = sum(m.comments for m in metrics)
            total_shares = sum(m.shares for m in metrics)
            total_views = sum(m.views for m in metrics)

            PostPerformance.objects.update_or_create(
                post_id=p['post_id'],
                defaults={
                    'likes': total_likes,
                    'comments': total_comments,
                    'shares': total_shares,
                    'views': total_views
                }
            )
            logger.info(f"Aggregated performance for post {p['post_id']}")
        except Exception as e:
            logger.error(f"Failed aggregation for post {p['post_id']}: {str(e)}")