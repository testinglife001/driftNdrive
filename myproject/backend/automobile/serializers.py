from rest_framework import serializers

from common.cloudinary_utils import upload_image_to_cloudinary

from .models import Automobile, AutomobileContent, Vehicle
from .services.marketplace_formatter import MarketplaceFormatter


class AutomobileSerializer(serializers.ModelSerializer):
    front_view_image = serializers.ImageField(write_only=True, required=False)
    rear_view_image = serializers.ImageField(write_only=True, required=False)
    interior_view_image = serializers.ImageField(write_only=True, required=False)
    exterior_view_image = serializers.ImageField(write_only=True, required=False)

    class Meta:
        model = Automobile
        fields = "__all__"

    def _upload_and_get_url(self, image_file, folder_suffix):
        res = upload_image_to_cloudinary(
            image_file,
            folder=f"automobile/images/{folder_suffix}",
        )
        return getattr(res, "url", "") or str(res)

    def _apply_view_uploads(self, instance, validated_data):
        mappings = [
            ("front_view_image", "front_view_image_url", "front"),
            ("rear_view_image", "rear_view_image_url", "rear"),
            ("interior_view_image", "interior_view_image_url", "interior"),
            ("exterior_view_image", "exterior_view_image_url", "exterior"),
        ]
        for input_key, model_key, folder_suffix in mappings:
            image_file = validated_data.pop(input_key, None)
            if image_file:
                validated_data[model_key] = self._upload_and_get_url(image_file, folder_suffix)

    def create(self, validated_data):
        self._apply_view_uploads(None, validated_data)
        instance = super().create(validated_data)
        instance.image_urls = instance.ordered_image_urls()
        instance.save(update_fields=["image_urls"])
        return instance

    def update(self, instance, validated_data):
        self._apply_view_uploads(instance, validated_data)
        instance = super().update(instance, validated_data)
        instance.image_urls = instance.ordered_image_urls()
        instance.save(update_fields=["image_urls"])
        return instance


class VehicleSerializer(AutomobileSerializer):
    class Meta(AutomobileSerializer.Meta):
        model = Vehicle


class AutomobileContentSerializer(serializers.ModelSerializer):
    class Meta:
        model = AutomobileContent
        fields = "__all__"


class MarketplaceBlastDataSerializer(serializers.Serializer):
    automobile_id = serializers.IntegerField(source="id")
    title = serializers.CharField()
    description = serializers.CharField()
    marketplace_copy = serializers.SerializerMethodField()
    marketplace_title = serializers.SerializerMethodField()
    price = serializers.SerializerMethodField()
    currency = serializers.SerializerMethodField()
    year = serializers.SerializerMethodField()
    make = serializers.SerializerMethodField()
    model = serializers.SerializerMethodField()
    mileage = serializers.SerializerMethodField()
    fuel_type = serializers.SerializerMethodField()
    transmission = serializers.SerializerMethodField()
    color = serializers.SerializerMethodField()
    condition = serializers.SerializerMethodField()
    location = serializers.SerializerMethodField()
    primary_image_url = serializers.SerializerMethodField()
    image_urls = serializers.SerializerMethodField()
    session_id = serializers.CharField(read_only=True)
    modifications = serializers.SerializerMethodField()
    # In MarketplaceBlastDataSerializer, add:
    api_endpoint = serializers.SerializerMethodField()

    def get_api_endpoint(self, obj):
        from django.conf import settings
        return getattr(settings, 'SITE_BASE_URL', 'http://127.0.0.1:8000')

    def get_modifications(self, obj):
        car = getattr(obj, "car", None)
        if not car:
            return []
        return [
            {
                "category": cm.modification.category.name,
                "name": cm.modification.name,
                "brand": cm.brand_name,
                "notes": cm.notes,
            }
            for cm in car.car_modifications.all()
        ]

    def get_marketplace_copy(self, obj):
        content = obj.active_content or obj.contents.last()
        base_copy = content.marketplace_copy if content else obj.description
        return MarketplaceFormatter.sanitize(base_copy, self.get_modifications(obj))

    def get_marketplace_title(self, obj):
        content = obj.active_content or obj.contents.last()
        if content and content.marketplace_title:
            return content.marketplace_title
        car = getattr(obj, "car", None)
        if car:
            return f"{car.model_year} {car.brand} {car.model_name} - {car.mileage:,}km"
        return obj.title

    def get_price(self, obj):
        car = getattr(obj, "car", None)
        return float(car.price) if car and car.price else None

    def get_currency(self, obj):
        car = getattr(obj, "car", None)
        return car.currency if car else "BDT"

    def get_year(self, obj):
        car = getattr(obj, "car", None)
        return car.model_year if car else None

    def get_make(self, obj):
        car = getattr(obj, "car", None)
        return car.brand if car else ""

    def get_model(self, obj):
        car = getattr(obj, "car", None)
        return car.model_name if car else ""

    def get_mileage(self, obj):
        car = getattr(obj, "car", None)
        return car.mileage if car else None

    def get_fuel_type(self, obj):
        car = getattr(obj, "car", None)
        return car.fuel_type if car else ""

    def get_transmission(self, obj):
        car = getattr(obj, "car", None)
        return car.transmission if car else ""

    def get_color(self, obj):
        car = getattr(obj, "car", None)
        return car.color if car else ""

    def get_condition(self, obj):
        return "Used - Good"

    def get_location(self, obj):
        car = getattr(obj, "car", None)
        return car.location if car else "Baridhara, Dhaka"

    def get_primary_image_url(self, obj):
        urls = obj.ordered_image_urls()
        return urls[0] if urls else ""
    
    def get_image_urls(self, obj):
        return obj.ordered_image_urls()
    


class MarketplaceListingCallbackSerializer(serializers.Serializer):
    automobile_id = serializers.IntegerField()
    listing_id = serializers.CharField(required=False, allow_blank=True)
    listing_url = serializers.URLField(required=False, allow_blank=True)
    status = serializers.ChoiceField(choices=["published", "failed", "pending_review"])
    error_message = serializers.CharField(required=False, allow_blank=True)
    screenshot_url = serializers.URLField(required=False, allow_blank=True)
