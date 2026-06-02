# vehicle_ads/models.py

from django.conf import settings
from django.db import models
from django.utils.translation import gettext_lazy as _


class VehicleAdStatus(models.TextChoices):
    PENDING = "pending", _("Pending")
    PROCESSING = "processing", _("Processing")
    GENERATED = "generated", _("Generated")
    PUBLISHED = "published", _("Published")
    FAILED = "failed", _("Failed")


class InputType(models.TextChoices):
    TEXT = "text", "Text"
    IMAGE = "image", "Image"
    AUDIO = "audio", "Audio"


class VehicleAd(models.Model):
    # 🔹 INPUT
    input_type = models.CharField(
        max_length=10, choices=InputType.choices, default=InputType.TEXT
    )

    raw_vehicle_text = models.TextField(blank=True, default="")
    image = models.ImageField(upload_to="vehicle_ads/images/", null=True, blank=True)
    audio = models.FileField(upload_to="vehicle_ads/audio/", null=True, blank=True)

    extracted_text = models.TextField(blank=True, default="")

    # 🔹 STRUCTURED DATA
    vehicle_code = models.CharField(max_length=50, blank=True)
    model = models.CharField(max_length=150, blank=True)
    grade = models.CharField(max_length=150, blank=True)
    year = models.CharField(max_length=10, blank=True)
    engine = models.CharField(max_length=100, blank=True)
    transmission = models.CharField(max_length=50, blank=True)
    mileage = models.CharField(max_length=50, blank=True)
    color = models.CharField(max_length=80, blank=True)
    seating = models.CharField(max_length=20, blank=True)
    auction_grade = models.CharField(max_length=20, blank=True)
    price = models.CharField(max_length=50, blank=True)
    contact_phone = models.CharField(max_length=50, blank=True)
    location = models.CharField(max_length=200, blank=True)

    features = models.JSONField(default=list, blank=True)
    services = models.JSONField(default=list, blank=True)
    ai_content_json = models.JSONField(default=dict, blank=True)
    ai_media_json = models.JSONField(default=dict, blank=True)

    # 🔹 GENERATED CONTENT
    generated_main_post = models.TextField(blank=True)
    facebook_boost_ad = models.TextField(blank=True)
    headline_options = models.JSONField(default=list, blank=True)
    engagement_strategy = models.TextField(blank=True)
    video_script = models.TextField(blank=True)
    seo_keywords = models.JSONField(default=list, blank=True)
    hashtags = models.JSONField(default=list, blank=True)

    # 🔹 FACEBOOK
    facebook_post_id = models.CharField(max_length=100, blank=True)

    # 🔹 WORKFLOW
    status = models.CharField(
        max_length=20,
        choices=VehicleAdStatus.choices,
        default=VehicleAdStatus.PENDING,
    )
    error_message = models.TextField(blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # 🔥 STATE METHODS
    def mark_processing(self):
        self.status = VehicleAdStatus.PROCESSING
        self.save(update_fields=["status"])

    def mark_generated(self):
        self.status = VehicleAdStatus.GENERATED
        self.save(update_fields=["status"])

    def mark_failed(self, error):
        self.status = VehicleAdStatus.FAILED
        self.error_message = str(error)
        self.save(update_fields=["status", "error_message"])

    def mark_published(self, fb_id):
        self.status = VehicleAdStatus.PUBLISHED
        self.facebook_post_id = fb_id
        self.save(update_fields=["status", "facebook_post_id"])

    def __str__(self):
        return f"{self.model} ({self.status})"








'''
# vehicle_ads/models.py
from django.conf import settings
from django.db import models
from django.conf import settings
from django.utils.translation import gettext_lazy as _


class VehicleAdStatus(models.TextChoices):
    PENDING = "pending", _("Pending")
    PROCESSING = "processing", _("Processing")
    GENERATED = "generated", _("Generated")
    PUBLISHED = "published", _("Published to Facebook")
    FAILED = "failed", _("Failed")


class VehicleAd(models.Model):
    """
    Represents a single vehicle advertisement lifecycle:
    raw input -> AI extraction -> generated content -> Facebook publish.
    """

    raw_vehicle_text = models.TextField(
        help_text="The original pasted vehicle description from the user."
    )

    vehicle_code = models.CharField(max_length=50, blank=True, default="")
    model = models.CharField(max_length=150, blank=True, default="")
    grade = models.CharField(max_length=150, blank=True, default="")
    year = models.CharField(max_length=10, blank=True, default="")
    engine = models.CharField(max_length=100, blank=True, default="")
    transmission = models.CharField(max_length=50, blank=True, default="")
    mileage = models.CharField(max_length=50, blank=True, default="")
    color = models.CharField(max_length=80, blank=True, default="")
    seating = models.CharField(max_length=20, blank=True, default="")
    auction_grade = models.CharField(max_length=20, blank=True, default="")
    price = models.CharField(max_length=50, blank=True, default="")
    contact_phone = models.CharField(max_length=50, blank=True, default="")
    location = models.CharField(max_length=200, blank=True, default="")

    # ADD THESE FIELDS
    input_type = models.CharField(
        max_length=10,
        choices=[
            ("text", "Text"),
            ("image", "Image"),
            ("audio", "Audio"),
        ],
        default="text"
    )

    image = models.ImageField(upload_to="vehicle_ads/images/", null=True, blank=True)
    audio = models.FileField(upload_to="vehicle_ads/audio/", null=True, blank=True)

    extracted_text = models.TextField(blank=True, default="")

    features = models.JSONField(
        default=list,
        blank=True,
        help_text="List of vehicle feature strings extracted by AI.",
    )
    services = models.JSONField(
        default=list,
        blank=True,
        help_text="List of dealer services extracted by AI.",
    )

    generated_main_post = models.TextField(
        blank=True,
        default="",
        help_text="300-400 word Facebook advertisement post.",
    )
    facebook_boost_ad = models.TextField(
        blank=True,
        default="",
        help_text="50-100 word short boost ad copy.",
    )
    headline_options = models.JSONField(
        default=list,
        blank=True,
        help_text="Five alternative headline strings.",
    )
    engagement_strategy = models.TextField(
        blank=True,
        default="",
        help_text="Comment/engagement strategy for the post.",
    )
    video_script = models.TextField(
        blank=True,
        default="",
        help_text="30-second promotional video script.",
    )
    seo_keywords = models.JSONField(
        default=list,
        blank=True,
        help_text="Ten SEO keyword strings.",
    )
    hashtags = models.JSONField(
        default=list,
        blank=True,
        help_text="Ten hashtag strings.",
    )

    facebook_post_id = models.CharField(
        max_length=100,
        blank=True,
        default="",
        help_text="The post ID returned by Facebook Graph API.",
    )

    status = models.CharField(
        max_length=20,
        choices=VehicleAdStatus.choices,
        default=VehicleAdStatus.PENDING,
        db_index=True,
    )
    error_message = models.TextField(
        blank=True,
        default="",
        help_text="Populated when status=failed.",
    )

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="vehicle_ads",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Vehicle Ad"
        verbose_name_plural = "Vehicle Ads"
        indexes = [
            models.Index(fields=["status"]),
            models.Index(fields=["model", "year"]),
            models.Index(fields=["created_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.model} {self.year} [{self.status}] (#{self.pk})"

    @property
    def is_published(self) -> bool:
        return self.status == VehicleAdStatus.PUBLISHED

    @property
    def display_price(self) -> str:
        return self.price if self.price else "Contact for Price"

    def mark_processing(self) -> None:
        self.status = VehicleAdStatus.PROCESSING
        self.error_message = ""
        self.save(update_fields=["status", "error_message", "updated_at"])

    def mark_generated(self) -> None:
        self.status = VehicleAdStatus.GENERATED
        self.error_message = ""
        self.save(update_fields=["status", "error_message", "updated_at"])

    def mark_failed(self, reason: str) -> None:
        self.status = VehicleAdStatus.FAILED
        self.error_message = reason
        self.save(update_fields=["status", "error_message", "updated_at"])

    def mark_published(self, fb_post_id: str) -> None:
        self.status = VehicleAdStatus.PUBLISHED
        self.facebook_post_id = fb_post_id
        self.save(update_fields=["status", "facebook_post_id", "updated_at"])
'''



