from rest_framework import serializers
from .models import MediasItem


class MediasItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = MediasItem
        fields = '__all__'
