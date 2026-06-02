social_media_manager/models/social_platform.py
from django.db import models


class SocialPlatform(models.Model):
    name = models.CharField(max_length=50)
    code = models.CharField(max_length=20, unique=True)

    api_base_url = models.URLField(blank=True)
    oauth_url = models.URLField(blank=True)

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["code"])
        ]

    def __str__(self):
        return self.name


class PlatformFeature(models.Model):
    platform = models.ForeignKey(SocialPlatform, on_delete=models.CASCADE)

    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)

    def __str__(self):
        return f"{self.platform} - {self.name}"