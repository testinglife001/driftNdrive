from rest_framework import serializers
from .models import VehicleAdsItem


class VehicleAdsItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = VehicleAdsItem
        fields = '__all__'
