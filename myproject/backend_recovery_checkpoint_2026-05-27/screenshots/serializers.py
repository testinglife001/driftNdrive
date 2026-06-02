from rest_framework import serializers
from .models import ScreenshotsItem


class ScreenshotsItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = ScreenshotsItem
        fields = '__all__'
