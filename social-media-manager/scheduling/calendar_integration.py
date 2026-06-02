# social_media_manager/scheduling/calendar_integration.py

from social_media_manager.models.scheduling import PostSchedule
from datetime import datetime
import pytz

class CalendarService:
    @staticmethod
    def get_calendar_events(start_date=None, end_date=None, timezone_str='Asia/Dhaka'):
        """
        Retrieve scheduled posts as calendar events
        """
        tz = pytz.timezone(timezone_str)
        events = PostSchedule.objects.all()

        if start_date:
            start_date = tz.localize(start_date)
            events = events.filter(scheduled_time__gte=start_date)
        if end_date:
            end_date = tz.localize(end_date)
            events = events.filter(scheduled_time__lte=end_date)
        
        calendar_events = [
            {
                "id": e.id,
                "title": e.post.caption or f"Post #{e.post.id}",
                "start": e.scheduled_time.astimezone(tz).isoformat(),
                "status": e.status,
                "platforms": [acc.platform.name for acc in e.post.accounts.all()]
            }
            for e in events
        ]
        return calendar_events