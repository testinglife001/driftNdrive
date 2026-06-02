/apps/posts/serializers.py

from rest_framework import serializers
from .models import Post, PostVariant, ScheduledPost
from apps.media.models import MediaFile


class MediaFileSerializer(serializers.ModelSerializer):

    class Meta:
        model = MediaFile
        fields = "__all__"


class PostVariantSerializer(serializers.ModelSerializer):

    class Meta:
        model = PostVariant
        fields = "__all__"


class PostSerializer(serializers.ModelSerializer):

    variants = PostVariantSerializer(many=True, read_only=True)
    media_files = MediaFileSerializer(many=True, read_only=True)

    class Meta:
        model = Post
        fields = [
            "id",
            "title",
            "caption",
            "status",
            "campaign",
            "created_by",
            "variants",
            "media_files",
            "created_at",
        ]


class ScheduledPostSerializer(serializers.ModelSerializer):

    post = PostSerializer()

    class Meta:
        model = ScheduledPost
        fields = "__all__"