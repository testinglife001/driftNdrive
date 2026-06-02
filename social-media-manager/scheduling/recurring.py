# social_media_manager/scheduling/recurring.py

from datetime import timedelta
from django.utils import timezone
from social_media_manager.models.scheduling import RecurringSchedule, PostSchedule
from social_media_manager.scheduling.scheduler import PostScheduler
import logging

logger = logging.getLogger(__name__)

class RecurringPostManager:
    @staticmethod
    def create_recurring_post(post, start_time, recurrence_type='daily', occurrences=5, timezone_str='Asia/Dhaka'):
        """
        Schedule recurring posts (daily, weekly, monthly)
        """
        schedule_times = []
        current_time = start_time

        for _ in range(occurrences):
            schedule_times.append(current_time)
            if recurrence_type == 'daily':
                current_time += timedelta(days=1)
            elif recurrence_type == 'weekly':
                current_time += timedelta(weeks=1)
            elif recurrence_type == 'monthly':
                current_time += timedelta(days=30)
        
        recurring_schedule = RecurringSchedule.objects.create(
            post=post,
            recurrence_type=recurrence_type,
            total_occurrences=occurrences,
            timezone=timezone_str
        )

        for time in schedule_times:
            PostScheduler.schedule_post(post, time, timezone_str)
        
        logger.info(f"Created recurring schedule {recurring_schedule.id} for post {post.id}")
        return recurring_schedule