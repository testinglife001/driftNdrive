1️⃣ social_media_manager/models/social_platforms.py
from django.db import models

class SocialPlatforms(models.Model):
    name = models.CharField(max_length=50, unique=True)
    slug = models.SlugField(unique=True)
    logo_url = models.URLField(blank=True, null=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name = "Social Platform"
        verbose_name_plural = "Social Platforms"
        ordering = ['name']

    def __str__(self):
        return self.name


class SocialAccount(models.Model):
    platform = models.ForeignKey(SocialPlatform, on_delete=models.CASCADE, related_name='accounts')
    user_id = models.CharField(max_length=100)
    username = models.CharField(max_length=150)
    access_token = models.TextField()
    refresh_token = models.TextField(blank=True, null=True)
    token_expires_at = models.DateTimeField(blank=True, null=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        unique_together = ('platform', 'user_id')
        indexes = [models.Index(fields=['user_id'])]
        verbose_name = "Social Account"
        verbose_name_plural = "Social Accounts"

    def __str__(self):
        return f"{self.username} ({self.platform.name})"


class PlatformPage(models.Model):
    account = models.ForeignKey(SocialAccount, on_delete=models.CASCADE, related_name='pages')
    name = models.CharField(max_length=150)
    page_id = models.CharField(max_length=100)
    is_active = models.BooleanField(default=True)

    class Meta:
        unique_together = ('account', 'page_id')
        verbose_name = "Platform Page"
        verbose_name_plural = "Platform Pages"

    def __str__(self):
        return self.name


class PlatformToken(models.Model):
    account = models.OneToOneField(SocialAccount, on_delete=models.CASCADE, related_name='token')
    access_token = models.TextField()
    refresh_token = models.TextField(blank=True, null=True)
    expires_at = models.DateTimeField()

    class Meta:
        verbose_name = "Platform Token"
        verbose_name_plural = "Platform Tokens"

    def __str__(self):
        return f"Token for {self.account.username}"