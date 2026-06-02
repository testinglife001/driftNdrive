from rest_framework import serializers
from .models import SocialMediaManagerItem


class SocialMediaManagerItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = SocialMediaManagerItem
        fields = '__all__'
