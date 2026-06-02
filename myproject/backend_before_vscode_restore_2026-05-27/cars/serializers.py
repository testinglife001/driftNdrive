from rest_framework import serializers
from .models import CarsItem


class CarsItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = CarsItem
        fields = '__all__'
