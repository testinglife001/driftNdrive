# social_media_manager/serializers/content.py

from rest_framework import serializers
from social_media_manager.models.content import SocialPost, PostMedia, PostTemplate, PostTag, PostHashtag

class PostTagSerializer(serializers.ModelSerializer):
    class Meta:
        model = PostTag
        fields = '__all__'

class PostHashtagSerializer(serializers.ModelSerializer):
    class Meta:
        model = PostHashtag
        fields = '__all__'

class PostMediaSerializer(serializers.ModelSerializer):
    class Meta:
        model = PostMedia
        fields = '__all__'

class PostTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = PostTemplate
        fields = '__all__'

class SocialPostSerializer(serializers.ModelSerializer):
    tags = PostTagSerializer(many=True, read_only=True)
    hashtags = PostHashtagSerializer(many=True, read_only=True)
    media = PostMediaSerializer(many=True, read_only=True)

    class Meta:
        model = SocialPost
        fields = '__all__'