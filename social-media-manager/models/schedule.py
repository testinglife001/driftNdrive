# social_media_manager/models/schedule.py

from django.db import models
from django.utils import timezone
from social_media_manager.models.content import SocialPost

class PostSchedule(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('published', 'Published'),
        ('failed', 'Failed')
    ]
    post = models.ForeignKey(SocialPost, on_delete=models.CASCADE, related_name='schedules')
    scheduled_time = models.DateTimeField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [
            models.Index(fields=['scheduled_time', 'status']),
        ]
        ordering = ['scheduled_time']

class RecurringSchedule(models.Model):
    RECURRENCE_CHOICES = [
        ('daily', 'Daily'),
        ('weekly', 'Weekly'),
        ('monthly', 'Monthly'),
    ]
    post = models.ForeignKey(SocialPost, on_delete=models.CASCADE, related_name='recurring')
    recurrence_type = models.CharField(max_length=20, choices=RECURRENCE_CHOICES)
    total_occurrences = models.PositiveIntegerField()
    timezone = models.CharField(max_length=50, default='Asia/Dhaka')
    created_at = models.DateTimeField(auto_now_add=True)