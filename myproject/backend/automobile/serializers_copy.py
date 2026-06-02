from rest_framework import serializers

from .models import Automobile
from .models_groups import FacebookGroup


class GroupCopySerializer(serializers.ModelSerializer):
    caption_preview = serializers.SerializerMethodField()
    caption = serializers.SerializerMethodField()
    groups = serializers.SerializerMethodField()
    image = serializers.SerializerMethodField()
    image_urls = serializers.SerializerMethodField()
    vehicle_summary = serializers.SerializerMethodField()
    marketplace_copy = serializers.SerializerMethodField()
    marketplace_title = serializers.SerializerMethodField()
    group_post_text = serializers.SerializerMethodField()
    content_post = serializers.SerializerMethodField()
    fb_post = serializers.SerializerMethodField()

    class Meta:
        model = Automobile
        fields = [
            "id",
            "caption_preview",
            "caption",
            "groups",
            "image",
            "image_urls",
            "vehicle_summary",
            "marketplace_copy",
            "marketplace_title",
            "group_post_text",
            "content_post",
            "fb_post",
        ]

    def _build_vehicle_summary(self, obj):
        parts = [
            str(obj.year or "").strip(),
            str(obj.make or "").strip(),
            str(obj.model or "").strip(),
            str(obj.location or "").strip(),
            str(obj.price or "").strip(),
        ]
        return " | ".join(part for part in parts if part).strip()

    def _build_caption(self, obj):
        content = obj.active_content or obj.contents.last()
        base = ""
        if content:
            base = (
                getattr(content, "content_post", "")
                or getattr(content, "fb_post", "")
                or getattr(content, "marketplace_copy", "")
                or getattr(content, "marketplace_title", "")
                or ""
            )
        if not base:
            base = obj.group_post_text or obj.description or obj.title or self._build_vehicle_summary(obj)
        tags = ""
        if content and getattr(content, "hashtags", None):
            tags = " ".join(getattr(content, "hashtags", []) or [])
        caption = f"{base}\n\n{tags}".strip()
        return caption or self._build_vehicle_summary(obj) or (obj.description or obj.title or "")

    def get_caption_preview(self, obj):
        return self._build_caption(obj)

    def get_caption(self, obj):
        return self._build_caption(obj)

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

    def get_vehicle_summary(self, obj):
        return self._build_vehicle_summary(obj)

    def get_marketplace_copy(self, obj):
        content = obj.active_content or obj.contents.last()
        if content and getattr(content, "marketplace_copy", ""):
            return getattr(content, "marketplace_copy", "")
        return obj.description or obj.title or self._build_vehicle_summary(obj)

    def get_marketplace_title(self, obj):
        content = obj.active_content or obj.contents.last()
        if content and getattr(content, "marketplace_title", ""):
            return getattr(content, "marketplace_title", "")
        return obj.title or self._build_vehicle_summary(obj)

    def get_group_post_text(self, obj):
        content = obj.active_content or obj.contents.last()
        if content and getattr(content, "content_post", ""):
            return getattr(content, "content_post", "")
        return obj.group_post_text or obj.description or obj.title or self._build_vehicle_summary(obj)

    def get_content_post(self, obj):
        return self.get_group_post_text(obj)

    def get_fb_post(self, obj):
        return self.get_group_post_text(obj)
