# vehicle_ads/serializers.py
from rest_framework import serializers
from .models import VehicleAd


class GenerateAdInputSerializer(serializers.Serializer):
    vehicle_text = serializers.CharField(required=False)
    image = serializers.ImageField(required=False)
    audio = serializers.FileField(required=False)


class VehicleAdListSerializer(serializers.ModelSerializer):
    class Meta:
        model = VehicleAd
        fields = [
            "id",
            "model",
            "grade",
            "year",
            "price",
            "status",
            "created_at",
            "updated_at",
        ]


class VehicleAdSerializer(serializers.ModelSerializer):
    created_by = serializers.StringRelatedField()

    class Meta:
        model = VehicleAd
        fields = "__all__"


class PublishResponseSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    facebook_post_id = serializers.CharField(allow_blank=True)
    message = serializers.CharField()
    ad_id = serializers.IntegerField()
