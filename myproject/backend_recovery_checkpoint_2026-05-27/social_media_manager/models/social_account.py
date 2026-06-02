# social_media_manager/models/social_account.py
from django.db import models
from django.conf import settings
from .social_platform import SocialPlatform


User = settings.AUTH_USER_MODEL


class SocialAccount(models.Model):

    user = models.ForeignKey(User, on_delete=models.CASCADE)

    platform = models.ForeignKey(SocialPlatform, on_delete=models.CASCADE)

    account_name = models.CharField(max_length=255)
    platform_user_id = models.CharField(max_length=255)

    access_token = models.TextField()
    refresh_token = models.TextField(blank=True)

    token_expires_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    last_synced_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [
            models.Index(fields=["platform_user_id"])
        ]

    def __str__(self):
        return self.account_name


class PlatformPage(models.Model):

    account = models.ForeignKey(SocialAccount, on_delete=models.CASCADE)

    page_id = models.CharField(max_length=255)
    page_name = models.CharField(max_length=255)

    access_token = models.TextField()

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.page_name


class PlatformToken(models.Model):

    account = models.ForeignKey(SocialAccount, on_delete=models.CASCADE)

    token_type = models.CharField(max_length=50)

    token_value = models.TextField()

    expires_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)