# autovehicle/serializers.py

from rest_framework import serializers
from .models import AutoVehicle, AutomationLog


class VehicleSerializer(serializers.ModelSerializer):
    class Meta:
        model = AutoVehicle
        fields = '__all__'


class AutomationLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AutomationLog
        fields = '__all__'