social_media_manager/models/scheduling.py
from django.db import models
from .content import SocialPost


class PostSchedule(models.Model):

    post = models.ForeignKey(SocialPost, on_delete=models.CASCADE)

    scheduled_date = models.DateField()
    scheduled_time = models.TimeField()

    timezone = models.CharField(max_length=50)


class RecurringSchedule(models.Model):

    post = models.ForeignKey(SocialPost, on_delete=models.CASCADE)

    cron_expression = models.CharField(max_length=100)


class CalendarEvent(models.Model):

    title = models.CharField(max_length=255)

    start = models.DateTimeField()
    end = models.DateTimeField()