from rest_framework import serializers
from .models import AutovehicleItem


class AutovehicleItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = AutovehicleItem
        fields = '__all__'
