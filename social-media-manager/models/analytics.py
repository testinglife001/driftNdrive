social_media_manager/models/analytics.py
from django.db import models
from .content import SocialPost


class EngagementMetric(models.Model):

    post = models.ForeignKey(SocialPost, on_delete=models.CASCADE)

    likes = models.IntegerField(default=0)
    comments = models.IntegerField(default=0)
    shares = models.IntegerField(default=0)

    impressions = models.IntegerField(default=0)

    recorded_at = models.DateTimeField(auto_now_add=True)


class AudienceInsight(models.Model):

    country = models.CharField(max_length=100)

    age_group = models.CharField(max_length=50)

    percentage = models.FloatField()


class PostPerformance(models.Model):

    post = models.ForeignKey(SocialPost, on_delete=models.CASCADE)

    reach = models.IntegerField(default=0)

    engagement_rate = models.FloatField(default=0)