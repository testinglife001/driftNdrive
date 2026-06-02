# social_media_manager/scheduling/bulk.py

from social_media_manager.scheduling.scheduler import PostScheduler
import logging

logger = logging.getLogger(__name__)

class BulkScheduler:
    @staticmethod
    def schedule_bulk_posts(posts, times, timezone_str='Asia/Dhaka'):
        """
        Schedule multiple posts at once.
        `posts` and `times` are lists of equal length
        """
        if len(posts) != len(times):
            raise ValueError("Posts and times lists must be the same length")
        
        scheduled = []
        for post, time in zip(posts, times):
            schedule = PostScheduler.schedule_post(post, time, timezone_str)
            scheduled.append(schedule)
        
        logger.info(f"Bulk scheduled {len(scheduled)} posts")
        return scheduled