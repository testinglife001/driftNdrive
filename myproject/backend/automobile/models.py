from django.db import models


class AutoStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    READY = "ready", "Ready"
    QUEUED = "queued", "Queued"
    PROCESSING = "processing", "Processing"
    GENERATED = "generated", "Generated"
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
    title = models.CharField(max_length=255, blank=True, default="")
    description = models.TextField(blank=True, default="")

    vehicle_type = models.CharField(max_length=120, default="Car")
    location = models.CharField(max_length=255, default="Dhaka, Bangladesh")
    year = models.PositiveIntegerField(null=True, blank=True, db_index=True)
    make = models.CharField(max_length=120, default="", db_index=True)
    model = models.CharField(max_length=120, default="", db_index=True)
    mileage = models.CharField(max_length=120, blank=True, default="")
    body_type = models.CharField(max_length=120, blank=True, default="Small Car")
    condition = models.CharField(max_length=120, blank=True, default="Excellent")
    price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True, db_index=True)
    fuel_type = models.CharField(max_length=120, blank=True, default="Petrol")
    transmission = models.CharField(max_length=120, blank=True, default="Automatic")

    image_urls = models.JSONField(default=list, blank=True)
    primary_image_url = models.URLField(blank=True, default="")

    primary_image = models.ImageField(upload_to="automobile/images/", null=True, blank=True)
    video = models.FileField(upload_to="automobile/videos/", null=True, blank=True)
    front_view_image_url = models.URLField(blank=True, default="")
    rear_view_image_url = models.URLField(blank=True, default="")
    interior_view_image_url = models.URLField(blank=True, default="")
    exterior_view_image_url = models.URLField(blank=True, default="")

    group_post_text = models.TextField(blank=True, default="")
    ai_content_json = models.JSONField(default=dict, blank=True)
    ai_media_json = models.JSONField(default=dict, blank=True)
    active_content = models.ForeignKey(
        "AutomobileContent",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="active_for_automobiles",
    )
    status = models.CharField(max_length=20, choices=AutoStatus.choices, default=AutoStatus.DRAFT, db_index=True)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "automobile_automobile"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "created_at"]),
            models.Index(fields=["year", "make", "model"]),
            models.Index(fields=["vehicle_type", "location"]),
            models.Index(fields=["status", "price"]),
        ]

    def __str__(self):
        return self.display_name or self.title or f"Automobile {self.pk}"

    @property
    def display_name(self):
        parts = [str(self.year) if self.year else "", self.make, self.model]
        name = " ".join(part for part in parts if part).strip()
        return name or self.title or ""

    @property
    def formatted_price(self):
        if self.price in (None, ""):
            return ""
        try:
            return f"BDT {self.price:,.0f}"
        except Exception:
            return f"BDT {self.price}"

    @property
    def primary_photo_url(self):
        if self.primary_image_url:
            return self.primary_image_url
        if self.image_urls:
            return self.image_urls[0]
        return ""

    def ordered_image_urls(self):
        urls = []
        if self.primary_image_url:
            urls.append(self.primary_image_url)
        if self.image_urls:
            urls.extend([u for u in self.image_urls if u and u not in urls])
        return urls

    def get_all_image_urls(self):
        return self.ordered_image_urls()

    def content_payload(self):
        return {
            "vehicle_type": self.vehicle_type or "Car",
            "location": self.location or "Dhaka, Bangladesh",
            "year": self.year,
            "make": self.make,
            "model": self.model,
            "mileage": self.mileage,
            "body_type": self.body_type or "Small Car",
            "condition": self.condition or "Excellent",
            "price": self.price,
            "fuel_type": self.fuel_type or "Petrol",
            "transmission": self.transmission or "Automatic",
            "description": self.description,
            "image_urls": self.get_all_image_urls(),
        }


class Vehicle(Automobile):
    class Meta:
        proxy = True
        verbose_name = "Vehicle"
        verbose_name_plural = "Vehicles"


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
    ai_content_json = models.JSONField(default=dict, blank=True)
    ai_media_json = models.JSONField(default=dict, blank=True)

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

