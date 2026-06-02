from django.db import models


class AutoStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    READY = "ready", "Ready"
    QUEUED = "queued", "Queued"
    PROCESSING = "processing", "Processing"
    PUBLISHED = "published", "Published"
    FAILED = "failed", "Failed"


class AutomationType(models.TextChoices):
    GROUP_POST = "group_post", "Group Post"
    MARKETPLACE_LISTING = "marketplace_listing", "Marketplace Listing"


class AutomationStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    SUCCESS = "success", "Success"
    FAILED = "failed", "Failed"
    RETRYING = "retrying", "Retrying"


class Automobile(models.Model):
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, default="")

    vehicle_type = models.CharField(max_length=120, default="Sedan")
    location = models.CharField(max_length=255, default="")
    year = models.PositiveIntegerField(null=True, blank=True)
    make = models.CharField(max_length=120, default="")
    model = models.CharField(max_length=120, default="")
    price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)

    image_urls = models.JSONField(default=list, blank=True)
    primary_image_url = models.URLField(blank=True, default="")

    # Add missing fields
    primary_image = models.ImageField(upload_to='automobile/images/', null=True, blank=True)
    video = models.FileField(upload_to='automobile/videos/', null=True, blank=True)
    front_view_image_url = models.URLField(blank=True, default="")
    rear_view_image_url = models.URLField(blank=True, default="")
    interior_view_image_url = models.URLField(blank=True, default="")
    exterior_view_image_url = models.URLField(blank=True, default="")

    group_post_text = models.TextField(blank=True, default="")
    active_content = models.ForeignKey(
        "AutomobileContent",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="active_for_automobiles"
    )
    status = models.CharField(max_length=20, choices=AutoStatus.choices, default=AutoStatus.DRAFT)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.title} ({self.id})"

    def ordered_image_urls(self):
        """Return primary image followed by extra image_urls."""
        urls = []
        if self.primary_image_url:
            urls.append(self.primary_image_url)
        if self.image_urls:
            urls.extend([u for u in self.image_urls if u not in urls])
        return urls

    def get_all_image_urls(self):
        urls = []
        if self.primary_image_url:
            urls.append(self.primary_image_url)
        for url in self.image_urls or []:
            if url and url not in urls:
                urls.append(url)
        return urls


class AutomationLog(models.Model):
    automobile = models.ForeignKey(Automobile, on_delete=models.CASCADE, related_name="automation_logs")
    automation_type = models.CharField(max_length=40, choices=AutomationType.choices)
    status = models.CharField(max_length=20, choices=AutomationStatus.choices, default=AutomationStatus.PENDING)
    target = models.CharField(max_length=255, blank=True, default="")
    attempt = models.PositiveIntegerField(default=1)
    message = models.TextField(blank=True, default="")
    payload = models.JSONField(default=dict, blank=True)
    result = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class PostTracking(models.Model):
    automobile = models.ForeignKey(Automobile, on_delete=models.CASCADE, related_name="post_tracking")
    platform = models.CharField(max_length=40, default="facebook")
    group_id = models.CharField(max_length=128, blank=True, default="")
    group_url = models.URLField(blank=True, default="")
    post_url = models.URLField(blank=True, default="")
    external_post_id = models.CharField(max_length=255, blank=True, default="")
    status = models.CharField(max_length=20, choices=AutomationStatus.choices, default=AutomationStatus.PENDING)
    error = models.TextField(blank=True, default="")
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


# Legacy compatibility models
# These models are kept to satisfy older admin/tasks imports while the
# automobile module is being migrated to the newer automation schema.
class AutomobileContent(models.Model):
    automobile = models.ForeignKey(Automobile, on_delete=models.CASCADE, related_name="contents")
    slug = models.SlugField(max_length=200, blank=True, default="")

    fb_post = models.TextField(blank=True, default="")
    content_post = models.TextField(blank=True, default="")
    reel_caption = models.TextField(blank=True, default="")
    story_caption = models.TextField(blank=True, default="")
    short_video_script = models.TextField(blank=True, default="")
    youtube_title = models.CharField(max_length=255, blank=True, default="")
    youtube_description = models.TextField(blank=True, default="")
    hashtags = models.JSONField(default=list, blank=True)

    fb_post_id = models.CharField(max_length=255, blank=True, default="")
    fb_story_id = models.CharField(max_length=255, blank=True, default="")
    fb_reel_id = models.CharField(max_length=255, blank=True, default="")
    ig_post_id = models.CharField(max_length=255, blank=True, default="")
    ig_reel_id = models.CharField(max_length=255, blank=True, default="")
    yt_video_id = models.CharField(max_length=255, blank=True, default="")

    fb_post_url = models.URLField(blank=True, default="")
    fb_story_url = models.URLField(blank=True, default="")
    fb_reel_url = models.URLField(blank=True, default="")
    ig_post_url = models.URLField(blank=True, default="")
    ig_reel_url = models.URLField(blank=True, default="")
    yt_video_url = models.URLField(blank=True, default="")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


class ScheduledPost(models.Model):
    content = models.ForeignKey(AutomobileContent, on_delete=models.CASCADE, related_name="scheduled_posts")
    publish_at = models.DateTimeField()
    is_published = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-publish_at"]



