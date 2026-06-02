from rest_framework import serializers
from django.core.files.uploadedfile import UploadedFile
from common.cloudinary_utils import upload_image_to_cloudinary

from .models import (
    Car,
    MarketplaceListing,
    ModificationCategory,
    Modification,
    CarModification,
    ModificationAssetTemplate,
    VisualModProject,
    VisualModLayer,
    VisualModProjectSnapshot,
    VisualModProjectExport,
    CustomPreset,
    CarPart, CarPartImage

)
from .models_groups import (
    FbGroup, CarGroupPost, FbAccount,
    GroupEngagementLog, GroupComplianceLog,
)
from .services.helpers import get_cloudinary_url


class ModificationCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = ModificationCategory
        fields = "__all__"


class ModificationSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)

    class Meta:
        model = Modification
        fields = "__all__"


class CarModificationSerializer(serializers.ModelSerializer):
    modification_name = serializers.CharField(source="modification.name", read_only=True)
    category_name = serializers.CharField(source="modification.category.name", read_only=True)

    class Meta:
        model = CarModification
        fields = "__all__"


class CarSerializer(serializers.ModelSerializer):
    main_image_url = serializers.SerializerMethodField()
    video_clip_url = serializers.SerializerMethodField()
    modifications_detail = CarModificationSerializer(source="car_modifications", many=True, read_only=True)

    class Meta:
        model = Car
        fields = "__all__"
        read_only_fields = ("created_by",)

    def get_main_image_url(self, obj):
        return get_cloudinary_url(obj.main_image or obj.image_url)

    def get_video_clip_url(self, obj):
        return get_cloudinary_url(obj.video_clip)

class VisualModLayerSerializer(serializers.ModelSerializer):
    resolved_asset_url = serializers.SerializerMethodField()

    class Meta:
        model = VisualModLayer
        fields = "__all__"
        read_only_fields = ('created_at', 'updated_at') # Exclude from create/update if managed automatically

    # Add validation if needed, e.g., for file uploads, hex color format etc.
    def validate_color_hex(self, value):
        if value and not value.startswith('#'):
            return '#' + value
        return value

    def get_resolved_asset_url(self, obj):
        if obj.asset_url:
            return obj.asset_url
        if obj.asset_file:
            request = self.context.get("request")
            if request:
                return request.build_absolute_uri(obj.asset_file.url)
            return obj.asset_file.url
        return ""


class VisualModProjectSerializer(serializers.ModelSerializer):
    layers = VisualModLayerSerializer(many=True, read_only=True)

    class Meta:
        model = VisualModProject
        fields = "__all__"
        read_only_fields = ("created_by", "created_at", "updated_at")


class ModificationAssetTemplateSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="modification.category.name", read_only=True)
    modification_name = serializers.CharField(source="modification.name", read_only=True)
    resolved_asset_url = serializers.SerializerMethodField()

    class Meta:
        model = ModificationAssetTemplate
        fields = "__all__"

    def get_resolved_asset_url(self, obj):
        if obj.image_url:
            return obj.image_url
        if obj.file:
            request = self.context.get("request")
            if request:
                return request.build_absolute_uri(obj.file.url)
            return obj.file.url
        return ""


class VisualModProjectSnapshotSerializer(serializers.ModelSerializer):
    layer_count = serializers.SerializerMethodField()

    class Meta:
        model = VisualModProjectSnapshot
        fields = "__all__"
        read_only_fields = ("created_by", "created_at", "layer_state")

    def get_layer_count(self, obj):
        return len(obj.layer_state or [])


class VisualModProjectExportSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()
    download_name = serializers.SerializerMethodField()

    class Meta:
        model = VisualModProjectExport
        fields = "__all__"
        read_only_fields = ("created_by", "created_at")

    def get_image_url(self, obj):
        request = self.context.get("request")
        if not obj.image_file:
            return ""
        if request:
            return request.build_absolute_uri(obj.image_file.url)
        return obj.image_file.url

    def get_download_name(self, obj):
        if obj.metadata and obj.metadata.get("download_name"):
            return obj.metadata["download_name"]
        name = getattr(obj.image_file, "name", "") or ""
        return name.split("/")[-1] if name else f"visual-export-{obj.id}.png"


class CustomPresetSerializer(serializers.ModelSerializer):
    template_names = serializers.SerializerMethodField()

    class Meta:
        model = CustomPreset
        fields = "__all__"
        read_only_fields = ("created_by", "created_at", "updated_at")

    def get_template_names(self, obj):
        return [t.name for t in obj.templates.all()]




class FbGroupSerializer(serializers.ModelSerializer):
    needs_warmup = serializers.BooleanField(source="needs_warmup", read_only=True)

    class Meta:
        model = FbGroup
        fields = "__all__"


class CarGroupPostSerializer(serializers.ModelSerializer):
    car_title = serializers.CharField(source="car.title", read_only=True)
    group_name = serializers.CharField(source="group.name", read_only=True)
    group_url = serializers.URLField(source="group.url", read_only=True)
    engagement_score = serializers.IntegerField(source="engagement_score", read_only=True)

    class Meta:
        model = CarGroupPost
        fields = [
            "id", "car", "car_title", "group", "group_name", "group_url",
            "caption_variation", "image_urls", "variation_key",
            "status", "scheduled_at", "attempted_at", "posted_at",
            "fb_post_id", "post_url", "error_message", "assistant_note",
            "clicks", "likes", "comments", "shares", "engagement_score",
            "processed_by", "created_at", "updated_at",
        ]
        read_only_fields = ("created_at", "updated_at")


class FbAccountSerializer(serializers.ModelSerializer):
    success_rate = serializers.SerializerMethodField()
    is_available = serializers.BooleanField(source="is_available", read_only=True)

    class Meta:
        model = FbAccount
        fields = [
            "id", "name", "username", "session_path", "proxy_url",
            "status", "health_score", "last_used_at", "last_success_at",
            "consecutive_failures", "total_posts", "total_success",
            "success_rate", "is_available", "quarantine_until", "ban_reason",
            "created_at", "updated_at",
        ]

    def get_success_rate(self, obj):
        return round((obj.total_success / max(obj.total_posts, 1)) * 100, 2)


class GroupEngagementLogSerializer(serializers.ModelSerializer):
    group_name = serializers.CharField(source="group.name", read_only=True)

    class Meta:
        model = GroupEngagementLog
        fields = "__all__"


class GroupComplianceLogSerializer(serializers.ModelSerializer):
    group_name = serializers.CharField(source="group.name", read_only=True)
    account_name = serializers.CharField(source="account.name", read_only=True)

    class Meta:
        model = GroupComplianceLog
        fields = [
            "id", "group", "group_name", "account", "account_name",
            "event_type", "details", "ip_address", "user_agent", "created_at",
        ]
        read_only_fields = ("created_at",)


# ----------------------------
# Marketplace Serializers
# ----------------------------


class MarketplaceVehicleSpecSerializer(serializers.Serializer):
    """
    Transform Car model fields into Marketplace form field values.
    Used for both API response and extension data payload.
    """

    # Identity
    automobile_id = serializers.IntegerField(source="id")
    title = serializers.CharField(source="title", max_length=80)
    marketplace_title = serializers.CharField(source="marketplace_title", required=False, allow_blank=True)

    # Price & Location
    price = serializers.DecimalField(source="price", max_digits=15, decimal_places=2)
    currency = serializers.CharField(source="currency", max_length=10)
    price_display = serializers.CharField(source="marketplace_price_display", required=False, allow_blank=True)
    location = serializers.CharField(source="location")
    location_coords = serializers.JSONField(source="marketplace_location_coords", required=False, allow_null=True)

    # Vehicle Specs
    year = serializers.IntegerField(source="model_year")
    make = serializers.CharField(source="brand")
    model_name = serializers.CharField(source="model_name")
    mileage = serializers.IntegerField(source="mileage")
    fuel_type = serializers.CharField(source="fuel_type")
    transmission = serializers.CharField(source="transmission")
    color = serializers.CharField(source="color", required=False, allow_blank=True)
    interior_color = serializers.CharField(source="interior_color", required=False, allow_blank=True)

    # Marketplace-specific
    vehicle_type = serializers.CharField(source="marketplace_vehicle_type", required=False, allow_blank=True)
    condition = serializers.CharField(source="marketplace_condition", required=False, allow_blank=True)
    availability = serializers.CharField(source="marketplace_availability", required=False, allow_blank=True)
    vin = serializers.CharField(source="marketplace_vin", required=False, allow_blank=True)

    # Media
    image_urls = serializers.SerializerMethodField()
    primary_image_url = serializers.SerializerMethodField()

    # AI Content
    marketplace_copy = serializers.CharField(source="generated_marketplace_copy", required=False, allow_blank=True)
    description = serializers.CharField(source="generated_post", required=False, allow_blank=True)

    def get_image_urls(self, obj):
        """Get all images for the car."""
        images = []
        # Add main image
        main_url = get_cloudinary_url(obj.main_image or obj.image_url)
        if main_url:
            images.append(main_url)
        return images

    def get_primary_image_url(self, obj):
        """Get primary image URL."""
        return get_cloudinary_url(obj.main_image or obj.image_url)

    def to_representation(self, instance):
        """Transform to extension-ready format."""
        data = super().to_representation(instance)

        # Format marketplace title if not set
        if not data.get("marketplace_title"):
            title_parts = [
                str(data.get("year", "")),
                data.get("make", ""),
                data.get("model_name", "")
            ]
            data["marketplace_title"] = " ".join(p for p in title_parts if p)

        # Format price display
        if not data.get("price_display"):
            currency = data.get("currency", "USD")
            price_val = data.get("price")
            if price_val:
                data["price_display"] = f"{currency} {int(price_val):,}"

        # Use marketplace copy if available, otherwise fall back to generated_post
        if not data.get("marketplace_copy"):
            data["marketplace_copy"] = data.get("description", "")

        return data


class MarketplaceListingSerializer(serializers.ModelSerializer):
    """Serializer for MarketplaceListing model."""

    car_title = serializers.CharField(source="car.title", read_only=True)
    car_id = serializers.IntegerField(source="car.id", read_only=True)
    can_retry = serializers.BooleanField(read_only=True)
    error_message = serializers.CharField(source="error_message", required=False, allow_blank=True)

    class Meta:
        model = MarketplaceListing
        fields = [
            "id", "car", "car_id", "car_title",
            "marketplace_listing_id", "marketplace_url",
            "status",
            "title", "description", "price", "image_urls",
            "vehicle_details",
            "scheduled_at", "posted_at", "expires_at", "last_synced_at",
            "error_message", "retry_count", "max_retries", "can_retry",
            "processed_by", "ip_address", "user_agent",
            "created_at", "updated_at",
        ]
        read_only_fields = ("created_at", "updated_at")

    def get_fields(self):
        """Apply custom field names for compatibility."""
        fields = super().get_fields()
        # Map marketplace_listing_id to listing_id for extension compatibility
        fields["listing_id"] = fields.pop("marketplace_listing_id")
        return fields

    def to_representation(self, instance):
        """Add extension-compatible field names."""
        data = super().to_representation(instance)
        # Add listing_id for extension callback compatibility
        data["listing_id"] = instance.marketplace_listing_id
        return data


class CarMarketplaceSerializer(serializers.ModelSerializer):
    """
    Car serializer optimized for marketplace listing.
    Returns all fields needed for extension to fill form.
    """

    marketplace_spec = serializers.SerializerMethodField()
    listing_status = serializers.SerializerMethodField()

    class Meta:
        model = Car
        fields = [
            "id", "title", "brand", "model_name", "model_year",
            "price", "currency", "location",
            "mileage", "fuel_type", "transmission", "color",
            "main_image", "image_url",
            "generated_marketplace_copy", "generated_post",
            "marketplace_title", "marketplace_price_display",
            "marketplace_location_coords",
            "marketplace_vehicle_type", "marketplace_condition",
            "marketplace_availability", "marketplace_vin",
            "marketplace_spec", "listing_status",
        ]

    def get_marketplace_spec(self, obj):
        """Return transformed marketplace spec."""
        serializer = MarketplaceVehicleSpecSerializer(obj)
        return serializer.data

    def get_listing_status(self, obj):
        """Get latest listing status for this car."""
        latest = obj.marketplace_listings.first()
        if latest:
            return {
                "status": latest.status,
                "listing_id": latest.marketplace_listing_id,
                "listing_url": latest.marketplace_url,
                "posted_at": latest.posted_at,
            }
        return None



class CarPartImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = CarPartImage
        fields = ["id", "image", "source_url"]


class CarPartSerializer(serializers.ModelSerializer):
    images = CarPartImageSerializer(many=True, read_only=True)

    class Meta:
        model = CarPart
        fields = ["id", "name", "slug", "images"]







