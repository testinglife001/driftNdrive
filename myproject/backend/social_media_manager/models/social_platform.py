# 1️⃣ social_media_manager/models/social_platforms.py
from django.db import models

class SocialPlatform(models.Model):
    username = models.CharField(max_length=50, unique=True)
    slug = models.SlugField(unique=True)
    logo_url = models.URLField(blank=True, null=True)
    is_active = models.BooleanField(default=True)
    code = models.CharField(max_length=50, unique=True)

    class Meta:
        verbose_name = "Social Platform"
        verbose_name_plural = "Social Platforms"
        ordering = ['username']

    def __str__(self):
        return self.username
