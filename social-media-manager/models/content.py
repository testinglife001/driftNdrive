social_media_manager/models/content.py
from django.db import models
from .social_account import SocialAccount
from .media import MediaAsset


class SocialPost(models.Model):

    STATUS = (
        ("draft", "Draft"),
        ("scheduled", "Scheduled"),
        ("published", "Published"),
        ("failed", "Failed"),
    )

    title = models.CharField(max_length=255)

    caption = models.TextField()

    status = models.CharField(max_length=20, choices=STATUS, default="draft")

    account = models.ForeignKey(SocialAccount, on_delete=models.CASCADE)

    scheduled_time = models.DateTimeField(null=True, blank=True)

    published_time = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)


class PostMedia(models.Model):

    post = models.ForeignKey(SocialPost, on_delete=models.CASCADE)

    media = models.ForeignKey(MediaAsset, on_delete=models.CASCADE)


class PostTag(models.Model):

    name = models.CharField(max_length=100)


class PostHashtag(models.Model):

    tag = models.CharField(max_length=100)


class PostTemplate(models.Model):

    name = models.CharField(max_length=200)

    caption_template = models.TextField()