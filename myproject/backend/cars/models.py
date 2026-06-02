from django.db import models
from .models_groups import (
    FbGroup,
    CarGroupPost,
    FbAccount,
    GroupEngagementLog,
    GroupComplianceLog,
)
from .models_mods import (
    ModificationCategory,
    Modification,
    CarModification,
    ModificationAssetTemplate,
    CustomPreset,
)
from cloudinary.models import CloudinaryField
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import UploadedFile
from PIL import Image
import logging
from common.cloudinary_utils import upload_image_to_cloudinary, upload_media_to_cloudinary

logger = logging.getLogger(__name__)


# ----------------------------
# Status Choices
# ----------------------------
class PublishStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    PROCESSING = "processing", "Processing"
    GENERATED = "generated", "Generated"
    POSTED = "posted", "Posted"
    SYNCED = "synced", "Catalog Synced"
    FAILED = "failed", "Failed"


# ----------------------------
# Marketplace Status Choices
# ----------------------------
class MarketplaceStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    LISTING = "listing", "Listing"
    SOLD = "sold", "Sold"
    EXPIRED = "expired", "Expired"
    FAILED = "failed", "Failed"


class VehicleType(models.TextChoices):
    CAR = "car", "Car"
    TRUCK = "truck", "Truck"
    MOTORCYCLE = "motorcycle", "Motorcycle"
    SUV = "suv", "SUV"
    VAN = "van", "Van"
    OTHER = "other", "Other"


class VehicleCondition(models.TextChoices):
    NEW = "new", "New"
    USED = "used", "Used"
    LIKE_NEW = "like_new", "Like New"
    RECONDITIONED = "reconditioned", "Reconditioned"


class VehicleAvailability(models.TextChoices):
    IN_STOCK = "in_stock", "In Stock"
    AVAILABLE = "available", "Available"
    SOLD = "sold", "Sold"
    RESERVED = "reserved", "Reserved"


# ----------------------------
# Helper: strict file filter
# ----------------------------

def _is_valid_image_file(file_obj):
    if not file_obj or not isinstance(file_obj, UploadedFile):
        return False
    if getattr(file_obj, "size", 0) == 0:
        return False
    try:
        img = Image.open(file_obj)
        img.verify()
        return True
    except Exception:
        return False
    finally:
        if hasattr(file_obj, "seek"):
            file_obj.seek(0)


def clean_cloudinary_field(field_value, expect_image=False):
    if not field_value:
        return None

    # Only allow actual uploaded file
    if isinstance(field_value, UploadedFile):
        if hasattr(field_value, "seek"):
            field_value.seek(0)
        if expect_image and not _is_valid_image_file(field_value):
            logger.warning("Invalid image file blocked before Cloudinary upload.")
            return None
        return field_value

    # Allow already uploaded Cloudinary resource
    if hasattr(field_value, "public_id"):
        return field_value

    # Block everything else (string, URL, etc.)
    return None


# ----------------------------
# Car Model
# ----------------------------
class Car(models.Model):

    # Identity
    title = models.CharField(max_length=255)
    brand = models.CharField(max_length=100, default="Toyota")
    model_name = models.CharField(max_length=100)
    model_year = models.PositiveIntegerField()
    registration_year = models.PositiveIntegerField(null=True, blank=True)

    # Technical Specs
    chassis_number = models.CharField(max_length=100, unique=True)
    engine_number = models.CharField(max_length=100, blank=True, default="")
    auction_point = models.CharField(max_length=20, blank=True, default="")
    grade = models.CharField(max_length=50, blank=True, default="")
    mileage = models.PositiveIntegerField()
    engine_capacity = models.PositiveIntegerField()

    # Aesthetics
    color = models.CharField(max_length=50, blank=True, default="")
    interior_color = models.CharField(max_length=50, blank=True, default="")
    fuel_type = models.CharField(max_length=100, default="Hybrid/Octane")
    transmission = models.CharField(max_length=50, default="Auto")
    seating_capacity = models.PositiveIntegerField(null=True, blank=True)
    features = models.TextField(blank=True, default="")
    modifications = models.ManyToManyField(
        Modification,
        through=CarModification,
        related_name="cars",
        blank=True
    )

    # Sales
    price = models.DecimalField(max_digits=15, decimal_places=2)
    currency = models.CharField(max_length=10, default="BDT")
    location = models.CharField(max_length=255, default="Baridhara, Dhaka")

    # Media
    main_image = CloudinaryField(
        "image",
        folder="dhakawheels/cars",
        transformation={"quality": "auto", "fetch_format": "auto"},
        null=True,
        blank=True,
    )

    image_url = models.URLField(
        blank=True,
        default="",
        help_text="External URL used when no upload is provided"
    )

    video_clip = CloudinaryField(
        "video",
        folder="dhakawheels/reels",
        null=True,
        blank=True,
    )

    # AI Content
    generated_post = models.TextField(blank=True, default="")
    generated_boost_ad = models.TextField(blank=True, default="")
    generated_story_copy = models.TextField(blank=True, default="")
    generated_reel_caption = models.TextField(blank=True, default="")
    generated_marketplace_copy = models.TextField(blank=True, default="")
    hashtags = models.JSONField(default=list, blank=True)
    ai_content_json = models.JSONField(default=dict, blank=True)
    ai_media_json = models.JSONField(default=dict, blank=True)

    # AI Generated Media URLs
    generated_story_image_url = models.URLField(max_length=500, blank=True, default="")
    generated_product_image_url = models.URLField(max_length=500, blank=True, default="")
    generated_cinematic_video_url = models.URLField(max_length=500, blank=True, default="")

    # External IDs
    fb_post_id = models.CharField(max_length=100, blank=True, default="")
    ig_post_id = models.CharField(max_length=100, blank=True, default="")
    fb_video_id = models.CharField(max_length=100, blank=True, default="")
    meta_catalog_item_id = models.CharField(max_length=100, blank=True, default="")

    # Status
    publish_status = models.CharField(
        max_length=20,
        choices=PublishStatus.choices,
        default=PublishStatus.DRAFT,
    )

    last_error = models.TextField(blank=True, default="")
    is_sold = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    needs_sync = models.BooleanField(default=False)
    created_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="cars_added",
    )

    # ----------------------------
    # Marketplace Fields
    # ----------------------------
    marketplace_title = models.CharField(
        max_length=80,
        blank=True,
        default="",
        help_text="Optimized short title for marketplace (max 80 chars)",
    )
    marketplace_price_display = models.CharField(
        max_length=30,
        blank=True,
        default="",
        help_text="Price formatted for display",
    )
    marketplace_location_coords = models.JSONField(
        null=True,
        blank=True,
        help_text="Latitude/longitude for location picker",
    )
    marketplace_vehicle_type = models.CharField(
        max_length=20,
        choices=VehicleType.choices,
        blank=True,
        default=VehicleType.CAR,
    )
    marketplace_condition = models.CharField(
        max_length=20,
        choices=VehicleCondition.choices,
        blank=True,
        default=VehicleCondition.USED,
    )
    marketplace_availability = models.CharField(
        max_length=20,
        choices=VehicleAvailability.choices,
        blank=True,
        default=VehicleAvailability.IN_STOCK,
    )
    marketplace_fuel_type = models.CharField(
        max_length=30,
        blank=True,
        default="",
    )
    marketplace_color_exterior = models.CharField(
        max_length=50,
        blank=True,
        default="",
    )
    marketplace_color_interior = models.CharField(
        max_length=50,
        blank=True,
        default="",
    )
    marketplace_transmission = models.CharField(
        max_length=20,
        blank=True,
        default="",
    )
    marketplace_vin = models.CharField(
        max_length=20,
        blank=True,
        default="",
        help_text="Vehicle Identification Number (optional)",
    )

    # ----------------------------
    # VALIDATION (CRITICAL)
    # ----------------------------
    def clean(self):
        if self.main_image and isinstance(self.main_image, UploadedFile):
            try:
                img = Image.open(self.main_image)
                img.verify()
            except Exception:
                raise ValidationError({"main_image": "Invalid image file"})
            finally:
                # Reset pointer (VERY IMPORTANT)
                if hasattr(self.main_image, "seek"):
                    self.main_image.seek(0)

    # ----------------------------
    # SAVE OVERRIDE (CRITICAL)
    # ----------------------------
    def save(self, *args, **kwargs):
        if self.main_image:
            try:
                self.main_image = upload_image_to_cloudinary(self.main_image, folder="dhakawheels/cars")
            except ValidationError:
                raise
            except Exception:
                raise ValidationError({"main_image": "Invalid image file."})

        if self.video_clip:
            try:
                self.video_clip = upload_media_to_cloudinary(self.video_clip, resource_type="video", folder="dhakawheels/reels")
            except ValidationError:
                raise
            except Exception:
                raise ValidationError({"video_clip": "Invalid video file."})

        # Block invalid inputs before Cloudinary sees them
        self.main_image = clean_cloudinary_field(self.main_image, expect_image=True)
        self.video_clip = clean_cloudinary_field(self.video_clip)

        super().save(*args, **kwargs)

    # ----------------------------
    # STATUS HELPERS
    # ----------------------------
    def mark_processing(self):
        self.publish_status = PublishStatus.PROCESSING
        self.last_error = ""
        self.save(update_fields=["publish_status", "last_error"])

    def mark_generated(self):
        self.publish_status = PublishStatus.GENERATED
        self.last_error = ""
        self.save()

    def mark_posted(self, post_id="", video_id=""):
        self.publish_status = PublishStatus.POSTED
        self.fb_post_id = post_id
        self.fb_video_id = video_id
        self.last_error = ""
        self.save()

    def mark_failed(self, reason):
        self.publish_status = PublishStatus.FAILED
        self.last_error = str(reason)
        self.save()

    def __str__(self):
        return f"{self.model_year} {self.brand} {self.model_name}"


# ----------------------------
# Marketplace Listing Model
# ----------------------------
class MarketplaceListing(models.Model):
    """Track each Facebook Marketplace listing attempt for a car."""

    car = models.ForeignKey(
        Car,
        on_delete=models.CASCADE,
        related_name="marketplace_listings",
    )
    account = models.ForeignKey(
        FbAccount,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="marketplace_listings",
    )

    # Listing details from Facebook
    marketplace_listing_id = models.CharField(max_length=100, blank=True, default="")
    marketplace_url = models.URLField(blank=True, default="")
    status = models.CharField(
        max_length=20,
        choices=MarketplaceStatus.choices,
        default=MarketplaceStatus.DRAFT,
    )

    # Content
    title = models.CharField(max_length=80, blank=True, default="")
    description = models.TextField(blank=True, default="")
    price = models.CharField(max_length=30, blank=True, default="")
    image_urls = models.JSONField(default=list, blank=True)

    # Vehicle specs copy (snapshot at listing time)
    vehicle_details = models.JSONField(default=dict, blank=True)

    # Timing
    scheduled_at = models.DateTimeField(null=True, blank=True)
    posted_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    last_synced_at = models.DateTimeField(null=True, blank=True)

    # Error tracking
    error_message = models.TextField(blank=True, default="")
    retry_count = models.PositiveIntegerField(default=0)
    max_retries = models.PositiveIntegerField(default=3)

    # Extension/Bot tracking
    processed_by = models.CharField(max_length=50, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "scheduled_at"]),
            models.Index(fields=["car", "status"]),
        ]

    def __str__(self):
        return f"{self.car} - {self.status.label if self.status else 'Draft'}"

    def mark_listing(self, listing_id="", url=""):
        """Mark as successfully listed."""
        self.status = MarketplaceStatus.LISTING
        self.marketplace_listing_id = listing_id
        self.marketplace_url = url
        self.posted_at = models.functions.Now()
        self.error_message = ""
        self.save(update_fields=[
            "status", "marketplace_listing_id", "marketplace_url",
            "posted_at", "error_message", "updated_at",
        ])

    def mark_sold(self):
        """Mark as sold."""
        self.status = MarketplaceStatus.SOLD
        self.save(update_fields=["status", "updated_at"])

    def mark_expired(self):
        """Mark as expired."""
        self.status = MarketplaceStatus.EXPIRED
        self.save(update_fields=["status", "updated_at"])

    def mark_failed(self, error_msg):
        """Mark as failed with error."""
        self.status = MarketplaceStatus.FAILED
        self.error_message = str(error_msg)
        self.retry_count += 1
        self.save(update_fields=["status", "error_message", "retry_count", "updated_at"])

    def can_retry(self):
        """Check if can retry."""
        return self.retry_count < self.max_retries and self.status == MarketplaceStatus.FAILED

class VisualModProject(models.Model):
    STATUS_CHOICES = [
        ("draft", "Draft"),
        ("final", "Final"),
    ]
    VIEW_TYPE_CHOICES = [
        ("side", "Side"),
        ("front", "Front"),
        ("rear", "Rear"),
        ("interior", "Interior"),
    ]

    car = models.ForeignKey("cars.Car", on_delete=models.CASCADE, related_name="visual_projects")
    created_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="visual_projects",
    )
    name = models.CharField(max_length=120, default="Build 1")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="draft")
    view_type = models.CharField(max_length=20, choices=VIEW_TYPE_CHOICES, default="side")
    notes = models.TextField(blank=True, default="")
    base_color_hex = models.CharField(max_length=7, blank=True, default="#ffffff")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at", "-created_at"]

    def __str__(self):
        return f"{self.car.title} - {self.name}"


class VisualModLayer(models.Model):
    """Stores information about visual modifications applied to a car."""
    ASSET_TYPE_CHOICES = [
        ("exterior", "Exterior"),
        ("interior", "Interior"),
        ("wheel", "Wheel"),
        ("rim", "Rim"),
        ("spoiler", "Spoiler"),
        ("body_kit", "Body Kit"),
        ("color_overlay", "Color Overlay"),
        ("paint", "Paint"),
        ("dent", "Dent"),
        ("sticker", "Sticker"),
    ]

    car = models.ForeignKey('cars.Car', on_delete=models.CASCADE, related_name='visual_mods')
    project = models.ForeignKey(
        "cars.VisualModProject",
        on_delete=models.CASCADE,
        related_name="layers",
        null=True,
        blank=True,
    )
    asset_type = models.CharField(max_length=50, choices=ASSET_TYPE_CHOICES)
    # Using FileField for local storage of assets. CloudinaryField can be used if preferred.
    asset_file = models.FileField(upload_to='mod_assets/', blank=True, null=True) 
    asset_url = models.URLField(blank=True, null=True, help_text="URL for pre-existing assets (e.g., from Cloudinary)")
    
    x_pos = models.IntegerField(default=0)
    y_pos = models.IntegerField(default=0)
    rotation = models.IntegerField(default=0) # degrees
    scale = models.FloatField(default=1.0) # scale factor

    # Specific properties for certain asset types
    color_hex = models.CharField(max_length=7, blank=True, null=True, help_text="Hex color code, e.g., #FF0000 for color overlays")
    z_index = models.IntegerField(default=0, help_text="Determines stacking order of layers")
    is_visible = models.BooleanField(default=True)
    is_locked = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.car.title} - {self.asset_type} ({self.asset_file.name if self.asset_file else self.asset_url})"

    class Meta:
        ordering = ['z_index', 'created_at']


class VisualModProjectSnapshot(models.Model):
    project = models.ForeignKey("cars.VisualModProject", on_delete=models.CASCADE, related_name="snapshots")
    name = models.CharField(max_length=140, default="Snapshot")
    layer_state = models.JSONField(default=list, blank=True)
    base_color_hex = models.CharField(max_length=7, blank=True, default="#ffffff")
    created_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="visual_project_snapshots",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.project.name} - {self.name}"


class VisualModProjectExport(models.Model):
    project = models.ForeignKey("cars.VisualModProject", on_delete=models.CASCADE, related_name="exports")
    image_file = models.FileField(upload_to="visual_exports/")
    metadata = models.JSONField(default=dict, blank=True)
    created_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="visual_project_exports",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.project.name} export #{self.id}"







class CarPart(models.Model):
    name = models.CharField(max_length=255)
    slug = models.SlugField(unique=True)

    def __str__(self):
        return self.name


class CarPartImage(models.Model):
    car_part = models.ForeignKey(CarPart, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="car_parts/")
    source_url = models.TextField()
    image_hash = models.CharField(max_length=64, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.car_part.name






class CarAssetCategory(models.Model):
    name = models.CharField(max_length=255)

    def __str__(self):
        return self.name


class CarAsset(models.Model):
    name = models.CharField(max_length=255)
    slug = models.SlugField(unique=True)

    category = models.ForeignKey(
        CarAssetCategory,
        on_delete=models.CASCADE,
        related_name="assets"
    )

    asset_type = models.CharField(max_length=100)  # wheel, spoiler, paint, interior etc.

    def __str__(self):
        return self.name


class CarAssetImage(models.Model):
    asset = models.ForeignKey(
        CarAsset,
        on_delete=models.CASCADE,
        related_name="images"
    )

    image = models.ImageField(upload_to="car_assets/")
    source_url = models.TextField()
    image_hash = models.CharField(max_length=64, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)














