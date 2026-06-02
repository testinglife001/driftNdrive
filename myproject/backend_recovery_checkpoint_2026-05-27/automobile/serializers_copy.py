from rest_framework import serializers

from .models import Automobile
from .models_groups import FacebookGroup


class GroupCopySerializer(serializers.ModelSerializer):
    caption = serializers.SerializerMethodField()
    groups = serializers.SerializerMethodField()
    image = serializers.SerializerMethodField()
    image_urls = serializers.SerializerMethodField()

    class Meta:
        model = Automobile
        fields = ["id", "caption", "groups", "image", "image_urls"]

    def get_caption(self, obj):
        content = obj.active_content or obj.contents.last()
        if not content:
            return obj.description or obj.title
        tags = " ".join(content.hashtags or [])
        base = content.content_post or content.fb_post or obj.description or obj.title
        return f"{base}\n\n{tags}".strip()

    def get_groups(self, obj):
        urls = list(FacebookGroup.objects.filter(is_active=True).values_list("url", flat=True))
        if urls:
            return urls
        return [
            "https://www.facebook.com/groups/1494416699026734/",
        ]

    def get_image(self, obj):
        urls = obj.ordered_image_urls()
        return urls[0] if urls else ""

    def get_image_urls(self, obj):
        return obj.ordered_image_urls()
