# celery_task_beat.py
5️⃣ Schedule Celery Tasks with django-celery-beat
from django_celery_beat.models import PeriodicTask, CrontabSchedule

schedule, _ = CrontabSchedule.objects.get_or_create(
    minute='*/5', hour='*', day_of_week='*', day_of_month='*', month_of_year='*'
)

PeriodicTask.objects.get_or_create(
    crontab=schedule,
    name='Publish Scheduled Posts',
    task='social_media_manager.tasks.publishing.publish_scheduled_posts'
)