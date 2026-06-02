2️⃣ social_media_manager/models/contents.py
from django.db import models
from django.utils import timezone
from social_media_manager.models.social_platform import SocialPlatform, SocialAccount

class PostTag(models.Model):
    name = models.CharField(max_length=50, unique=True)
    slug = models.SlugField(unique=True)

    class Meta:
        verbose_name = "Post Tag"
        verbose_name_plural = "Post Tags"
        ordering = ['name']

    def __str__(self):
        return self.name


class PostHashtag(models.Model):
    name = models.CharField(max_length=100, unique=True)

    class Meta:
        verbose_name = "Post Hashtag"
        verbose_name_plural = "Post Hashtags"

    def __str__(self):
        return self.name


class SocialPost(models.Model):
    STATUS_CHOICES = [
        ('draft', 'Draft'),
        ('scheduled', 'Scheduled'),
        ('published', 'Published'),
        ('failed', 'Failed'),
    ]

    account = models.ForeignKey(SocialAccount, on_delete=models.CASCADE, related_name='posts')
    title = models.CharField(max_length=255)
    caption = models.TextField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft')
    scheduled_at = models.DateTimeField(blank=True, null=True)
    published_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)
    tags = models.ManyToManyField(PostTag, blank=True)
    hashtags = models.ManyToManyField(PostHashtag, blank=True)

    class Meta:
        ordering = ['-scheduled_at', '-created_at']
        indexes = [models.Index(fields=['status', 'scheduled_at'])]

    def __str__(self):
        return f"{self.title} ({self.account.username})"


class PostMedia(models.Model):
    post = models.ForeignKey(SocialPost, on_delete=models.CASCADE, related_name='media')
    media_url = models.URLField()
    media_type = models.CharField(max_length=20, choices=[('image','Image'),('video','Video')])
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order']
        verbose_name = "Post Media"
        verbose_name_plural = "Post Media"

    def __str__(self):
        return f"Media {self.id} for {self.post.title}"


class PostTemplate(models.Model):
    title = models.CharField(max_length=150)
    content = models.TextField()
    media_urls = models.JSONField(blank=True, null=True)

    class Meta:
        verbose_name = "Post Template"
        verbose_name_plural = "Post Templates"

    def __str__(self):
        return self.title