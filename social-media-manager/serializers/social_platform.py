# social_media_manager/serializers/social_platform.py

from rest_framework import serializers
from social_media_manager.models.social_platform import SocialPlatform, SocialAccount, PlatformPage, PlatformToken

class SocialPlatformSerializer(serializers.ModelSerializer):
    class Meta:
        model = SocialPlatform
        fields = '__all__'

class SocialAccountSerializer(serializers.ModelSerializer):
    platform = SocialPlatformSerializer(read_only=True)

    class Meta:
        model = SocialAccount
        fields = '__all__'

class PlatformPageSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlatformPage
        fields = '__all__'

class PlatformTokenSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlatformToken
        fields = '__all__'