from rest_framework import serializers
from .models import TempImagesItem


class TempImagesItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = TempImagesItem
        fields = '__all__'
