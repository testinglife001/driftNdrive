social_media_manager/models/media.py
from django.db import models


class MediaAsset(models.Model):

    MEDIA_TYPES = (
        ("image", "Image"),
        ("video", "Video"),
    )

    file = models.FileField(upload_to="social_media/")
    thumbnail = models.ImageField(upload_to="social_media/thumbs", null=True, blank=True)

    media_type = models.CharField(max_length=20, choices=MEDIA_TYPES)

    created_at = models.DateTimeField(auto_now_add=True)


class MediaCollection(models.Model):

    name = models.CharField(max_length=200)

    created_at = models.DateTimeField(auto_now_add=True)


class MediaTag(models.Model):

    name = models.CharField(max_length=100)


class MediaCollectionItem(models.Model):

    collection = models.ForeignKey(MediaCollection, on_delete=models.CASCADE)
    media = models.ForeignKey(MediaAsset, on_delete=models.CASCADE)