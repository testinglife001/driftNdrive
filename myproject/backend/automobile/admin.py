from django.contrib import admin, messages
from django.shortcuts import redirect
from django.urls import path, reverse
from django.utils.html import format_html

from common.admin_buttons import ChangeFormButtonsMixin
from .models import Automobile, AutomobileContent, AutomationLog, PostTracking, ScheduledPost, Vehicle
from .services.facebook import post_to_facebook
from .services.instagram import publish_instagram
from .services.youtube import upload_youtube
from .tasks import (
    full_auto_pipeline,
    generate_content_task,
    generate_automobile_cinematic_video_task,
    generate_automobile_product_image_task,
    generate_automobile_story_image_task,
    generate_slideshow_task,
    generate_video_task,
    publish_content_task,
    regenerate_content_task,
)


def _latest_content_for(auto: Automobile):
    return auto.active_content or auto.contents.order_by("-created_at").first()


@admin.action(description="Generate AI")
def generate_ai_content(modeladmin, request, queryset):
    for auto in queryset:
        generate_content_task.delay(auto.id)
    modeladmin.message_user(request, f"Queued AI generation for {queryset.count()} vehicle(s).", level=messages.SUCCESS)


@admin.action(description="Full pipeline")
def run_full_pipeline(modeladmin, request, queryset):
    for auto in queryset:
        full_auto_pipeline.delay(auto.id)
    modeladmin.message_user(request, f"Queued full pipeline for {queryset.count()} vehicle(s).", level=messages.SUCCESS)


@admin.action(description="Story image")
def generate_story_image(modeladmin, request, queryset):
    for auto in queryset:
        generate_automobile_story_image_task.delay(auto.id)
    modeladmin.message_user(request, f"Queued story image generation for {queryset.count()} vehicle(s).", level=messages.SUCCESS)


@admin.action(description="Product image")
def generate_product_image(modeladmin, request, queryset):
    for auto in queryset:
        generate_automobile_product_image_task.delay(auto.id)
    modeladmin.message_user(request, f"Queued product image generation for {queryset.count()} vehicle(s).", level=messages.SUCCESS)


@admin.action(description="Reel/video")
def generate_video(modeladmin, request, queryset):
    for auto in queryset:
        generate_video_task.delay(auto.id)
    modeladmin.message_user(request, f"Queued video generation for {queryset.count()} vehicle(s).", level=messages.SUCCESS)


@admin.action(description="Cinematic video")
def generate_cinematic_video(modeladmin, request, queryset):
    for auto in queryset:
        generate_automobile_cinematic_video_task.delay(auto.id)
    modeladmin.message_user(request, f"Queued cinematic video generation for {queryset.count()} vehicle(s).", level=messages.SUCCESS)


@admin.action(description="Publish latest content")
def publish_latest_content(modeladmin, request, queryset):
    queued = 0
    skipped = 0
    for auto in queryset:
        content = _latest_content_for(auto)
        if not content:
            skipped += 1
            continue
        publish_content_task.delay(content.id)
        queued += 1
    if queued:
        modeladmin.message_user(request, f"Queued publishing for {queued} vehicle(s).", level=messages.SUCCESS)
    if skipped:
        modeladmin.message_user(request, f"Skipped {skipped} vehicle(s) without generated content.", level=messages.WARNING)


@admin.register(Automobile)
class AutomobileAdmin(ChangeFormButtonsMixin, admin.ModelAdmin):
    list_display = ("id", "title", "vehicle_type", "year", "make", "model", "status", "content_summary", "quick_actions", "created_at")
    search_fields = ("title", "make", "model", "location", "mileage", "fuel_type", "transmission")
    list_filter = ("status", "vehicle_type", "fuel_type", "transmission", "created_at")
    readonly_fields = ("created_at", "updated_at")
    actions = [
        generate_ai_content,
        run_full_pipeline,
        generate_story_image,
        generate_product_image,
        generate_video,
        generate_cinematic_video,
        publish_latest_content,
    ]

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path("<int:object_id>/generate-content/", self.admin_site.admin_view(self.generate_content_view), name="automobile_automobile_generate_content"),
            path("<int:object_id>/full-pipeline/", self.admin_site.admin_view(self.full_pipeline_view), name="automobile_automobile_full_pipeline"),
            path("<int:object_id>/generate-story-image/", self.admin_site.admin_view(self.generate_story_image_view), name="automobile_automobile_generate_story_image"),
            path("<int:object_id>/generate-product-image/", self.admin_site.admin_view(self.generate_product_image_view), name="automobile_automobile_generate_product_image"),
            path("<int:object_id>/generate-video/", self.admin_site.admin_view(self.generate_video_view), name="automobile_automobile_generate_video"),
            path("<int:object_id>/generate-cinematic-video/", self.admin_site.admin_view(self.generate_cinematic_video_view), name="automobile_automobile_generate_cinematic_video"),
            path("<int:object_id>/publish-latest-content/", self.admin_site.admin_view(self.publish_latest_content_view), name="automobile_automobile_publish_latest_content"),
        ]
        return custom_urls + urls

    def get_changeform_buttons(self, request, obj=None):
        if not obj:
            return []
        return [
            {"label": "Generate AI", "url": reverse("admin:automobile_automobile_generate_content", args=[obj.pk]), "class": "historylink"},
            {"label": "Full Pipeline", "url": reverse("admin:automobile_automobile_full_pipeline", args=[obj.pk]), "class": "historylink"},
            {"label": "Story Image", "url": reverse("admin:automobile_automobile_generate_story_image", args=[obj.pk]), "class": "historylink"},
            {"label": "Product Image", "url": reverse("admin:automobile_automobile_generate_product_image", args=[obj.pk]), "class": "historylink"},
            {"label": "Reel/video", "url": reverse("admin:automobile_automobile_generate_video", args=[obj.pk]), "class": "historylink"},
            {"label": "Cinematic Video", "url": reverse("admin:automobile_automobile_generate_cinematic_video", args=[obj.pk]), "class": "historylink"},
            {"label": "Publish Latest Content", "url": reverse("admin:automobile_automobile_publish_latest_content", args=[obj.pk]), "class": "deletelink"},
        ]

    def quick_actions(self, obj):
        gen_url = reverse("admin:automobile_automobile_generate_content", args=[obj.pk])
        pub_url = reverse("admin:automobile_automobile_publish_latest_content", args=[obj.pk])
        return format_html(
            '<a class="button" href="{}">Generate</a>&nbsp;'
            '<a class="button" href="{}">Publish</a>',
            gen_url, pub_url
        )
    quick_actions.short_description = "Quick Actions"

    def generate_content_view(self, request, object_id):
        auto = self.get_object(request, object_id)
        generate_content_task.delay(auto.id)
        self.message_user(request, "AI generation queued.", level=messages.SUCCESS)
        return redirect(f"../../{object_id}/change/")

    def full_pipeline_view(self, request, object_id):
        auto = self.get_object(request, object_id)
        full_auto_pipeline.delay(auto.id)
        self.message_user(request, "Full pipeline queued.", level=messages.SUCCESS)
        return redirect(f"../../{object_id}/change/")

    def generate_slideshow_view(self, request, object_id):
        auto = self.get_object(request, object_id)
        generate_slideshow_task.delay(auto.id)
        self.message_user(request, "Slideshow generation queued.", level=messages.SUCCESS)
        return redirect(f"../../{object_id}/change/")

    def generate_video_view(self, request, object_id):
        auto = self.get_object(request, object_id)
        generate_video_task.delay(auto.id)
        self.message_user(request, "Video generation queued.", level=messages.SUCCESS)
        return redirect(f"../../{object_id}/change/")

    def generate_story_image_view(self, request, object_id):
        auto = self.get_object(request, object_id)
        generate_automobile_story_image_task.delay(auto.id)
        self.message_user(request, "Story image generation queued.", level=messages.SUCCESS)
        return redirect(f"../../{object_id}/change/")

    def generate_product_image_view(self, request, object_id):
        auto = self.get_object(request, object_id)
        generate_automobile_product_image_task.delay(auto.id)
        self.message_user(request, "Product image generation queued.", level=messages.SUCCESS)
        return redirect(f"../../{object_id}/change/")

    def generate_cinematic_video_view(self, request, object_id):
        auto = self.get_object(request, object_id)
        generate_automobile_cinematic_video_task.delay(auto.id)
        self.message_user(request, "Cinematic video generation queued.", level=messages.SUCCESS)
        return redirect(f"../../{object_id}/change/")

    def publish_latest_content_view(self, request, object_id):
        auto = self.get_object(request, object_id)
        content = _latest_content_for(auto)
        if not content:
            self.message_user(request, "No content found to publish.", level=messages.WARNING)
            return redirect(f"../../{object_id}/change/")
        publish_content_task.delay(content.id)
        self.message_user(request, "Publishing queued.", level=messages.SUCCESS)
        return redirect(f"../../{object_id}/change/")

    def content_summary(self, obj):
        parts = [
            f"post:{'yes' if obj.contents.exclude(fb_post_id='').exists() else 'no'}",
            f"yt:{'yes' if obj.contents.exclude(yt_video_id='').exists() else 'no'}",
            f"ig:{'yes' if obj.contents.exclude(ig_post_id='').exists() else 'no'}",
        ]
        return format_html("<span style='font-size:11px'>{}</span>", " | ".join(parts))

    content_summary.short_description = "Content"


@admin.register(Vehicle)
class VehicleAdmin(AutomobileAdmin):
    pass


@admin.register(AutomobileContent)
class AutomobileContentAdmin(ChangeFormButtonsMixin, admin.ModelAdmin):
    list_display = (
        "id",
        "automobile",
        "fb_status",
        "ig_status",
        "yt_status",
        "created_at",
    )
    search_fields = ("automobile__title", "automobile__make", "automobile__model", "fb_post_id", "ig_post_id", "yt_video_id")
    list_filter = ("created_at",)
    readonly_fields = (
        "fb_post_id",
        "fb_story_id",
        "fb_reel_id",
        "ig_post_id",
        "ig_reel_id",
        "yt_video_id",
        "fb_post_url",
        "fb_story_url",
        "fb_reel_url",
        "ig_post_url",
        "ig_reel_url",
        "yt_video_url",
        "created_at",
        "updated_at",
    )
    actions = ["publish_facebook", "publish_instagram", "publish_youtube", "publish_all_platforms", "regenerate_for_vehicle"]

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path("<int:object_id>/publish-facebook/", self.admin_site.admin_view(self.publish_facebook_view), name="automobile_automobilecontent_publish_facebook"),
            path("<int:object_id>/publish-instagram/", self.admin_site.admin_view(self.publish_instagram_view), name="automobile_automobilecontent_publish_instagram"),
            path("<int:object_id>/publish-youtube/", self.admin_site.admin_view(self.publish_youtube_view), name="automobile_automobilecontent_publish_youtube"),
            path("<int:object_id>/publish-all/", self.admin_site.admin_view(self.publish_all_view), name="automobile_automobilecontent_publish_all"),
            path("<int:object_id>/regenerate/", self.admin_site.admin_view(self.regenerate_view), name="automobile_automobilecontent_regenerate"),
        ]
        return custom_urls + urls

    def get_changeform_buttons(self, request, obj=None):
        if not obj:
            return []
        return [
            {"label": "Facebook", "url": reverse("admin:automobile_automobilecontent_publish_facebook", args=[obj.pk]), "class": "historylink"},
            {"label": "Instagram", "url": reverse("admin:automobile_automobilecontent_publish_instagram", args=[obj.pk]), "class": "historylink"},
            {"label": "YouTube", "url": reverse("admin:automobile_automobilecontent_publish_youtube", args=[obj.pk]), "class": "historylink"},
            {"label": "Publish All", "url": reverse("admin:automobile_automobilecontent_publish_all", args=[obj.pk]), "class": "deletelink"},
            {"label": "Regenerate", "url": reverse("admin:automobile_automobilecontent_regenerate", args=[obj.pk]), "class": "historylink"},
        ]

    def publish_facebook_view(self, request, object_id):
        content = self.get_object(request, object_id)
        result = post_to_facebook(content)
        content.fb_post_id = result.get("id", "")
        content.fb_post_url = result.get("url", "")
        content.save(update_fields=["fb_post_id", "fb_post_url", "updated_at"])
        self.message_user(request, "Facebook publish completed.", level=messages.SUCCESS)
        return redirect(f"../../{object_id}/change/")

    def publish_instagram_view(self, request, object_id):
        content = self.get_object(request, object_id)
        result = publish_instagram(content)
        content.ig_post_id = result.get("id", "")
        content.ig_post_url = result.get("url", "")
        content.save(update_fields=["ig_post_id", "ig_post_url", "updated_at"])
        self.message_user(request, "Instagram publish completed.", level=messages.SUCCESS)
        return redirect(f"../../{object_id}/change/")

    def publish_youtube_view(self, request, object_id):
        content = self.get_object(request, object_id)
        result = upload_youtube(content)
        content.yt_video_id = result.get("id", "")
        content.yt_video_url = result.get("url", "")
        content.save(update_fields=["yt_video_id", "yt_video_url", "updated_at"])
        self.message_user(request, "YouTube publish completed.", level=messages.SUCCESS)
        return redirect(f"../../{object_id}/change/")

    def publish_all_view(self, request, object_id):
        content = self.get_object(request, object_id)
        publish_content_task.delay(content.id)
        self.message_user(request, "Publishing to all platforms queued.", level=messages.SUCCESS)
        return redirect(f"../../{object_id}/change/")

    def regenerate_view(self, request, object_id):
        content = self.get_object(request, object_id)
        regenerate_content_task.delay(content.automobile_id)
        self.message_user(request, "Regeneration queued.", level=messages.SUCCESS)
        return redirect(f"../../{object_id}/change/")

    fieldsets = (
        ("Identity", {"fields": ("automobile", "slug")}),
        ("Generated Content", {"fields": ("fb_post", "content_post", "reel_caption", "story_caption", "short_video_script", "youtube_title", "youtube_description", "hashtags")}),
        ("Publishing", {"fields": ("fb_post_id", "fb_story_id", "fb_reel_id", "ig_post_id", "ig_reel_id", "yt_video_id", "fb_post_url", "fb_story_url", "fb_reel_url", "ig_post_url", "ig_reel_url", "yt_video_url")}),
        ("AI Payload", {"classes": ("collapse",), "fields": ("ai_content_json", "ai_media_json")}),
        ("Timestamps", {"classes": ("collapse",), "fields": ("created_at", "updated_at")}),
    )

    def fb_status(self, obj):
        return "published" if obj.fb_post_id else "pending"

    fb_status.short_description = "FB"

    def ig_status(self, obj):
        return "published" if obj.ig_post_id else "pending"

    ig_status.short_description = "IG"

    def yt_status(self, obj):
        return "published" if obj.yt_video_id else "pending"

    yt_status.short_description = "YT"

    @admin.action(description="Publish selected to Facebook")
    def publish_facebook(self, request, queryset):
        count = 0
        for content in queryset:
            try:
                result = post_to_facebook(content)
                content.fb_post_id = result.get("id", "")
                content.fb_post_url = result.get("url", "")
                content.save(update_fields=["fb_post_id", "fb_post_url", "updated_at"])
                count += 1
            except Exception as exc:
                self.message_user(request, f"Facebook publish failed for content #{content.id}: {exc}", level=messages.ERROR)
        if count:
            self.message_user(request, f"Published {count} content item(s) to Facebook.", level=messages.SUCCESS)

    @admin.action(description="Publish selected to Instagram")
    def publish_instagram(self, request, queryset):
        count = 0
        for content in queryset:
            try:
                result = publish_instagram(content)
                content.ig_post_id = result.get("id", "")
                content.ig_post_url = result.get("url", "")
                content.save(update_fields=["ig_post_id", "ig_post_url", "updated_at"])
                count += 1
            except Exception as exc:
                self.message_user(request, f"Instagram publish failed for content #{content.id}: {exc}", level=messages.ERROR)
        if count:
            self.message_user(request, f"Published {count} content item(s) to Instagram.", level=messages.SUCCESS)

    @admin.action(description="Publish selected to YouTube")
    def publish_youtube(self, request, queryset):
        count = 0
        for content in queryset:
            try:
                result = upload_youtube(content)
                content.yt_video_id = result.get("id", "")
                content.yt_video_url = result.get("url", "")
                content.save(update_fields=["yt_video_id", "yt_video_url", "updated_at"])
                count += 1
            except Exception as exc:
                self.message_user(request, f"YouTube publish failed for content #{content.id}: {exc}", level=messages.ERROR)
        if count:
            self.message_user(request, f"Published {count} content item(s) to YouTube.", level=messages.SUCCESS)

    @admin.action(description="Publish selected to all platforms")
    def publish_all_platforms(self, request, queryset):
        for content in queryset:
            publish_content_task.delay(content.id)
        self.message_user(request, f"Queued full publish for {queryset.count()} content item(s).", level=messages.SUCCESS)

    @admin.action(description="Regenerate content for vehicle")
    def regenerate_for_vehicle(self, request, queryset):
        auto_ids = list(queryset.values_list("automobile_id", flat=True).distinct())
        for auto_id in auto_ids:
            regenerate_content_task.delay(auto_id)
        self.message_user(request, f"Queued content regeneration for {len(auto_ids)} vehicle(s).", level=messages.SUCCESS)


@admin.register(AutomationLog)
class AutomationLogAdmin(admin.ModelAdmin):
    list_display = ("automobile", "automation_type", "status", "target", "created_at")
    list_filter = ("automation_type", "status", "created_at")
    search_fields = ("automobile__title", "target", "message")


@admin.register(PostTracking)
class PostTrackingAdmin(admin.ModelAdmin):
    list_display = ("automobile", "platform", "status", "group_url", "created_at")
    list_filter = ("platform", "status", "created_at")
    search_fields = ("automobile__title", "group_url", "post_url", "external_post_id")


@admin.register(ScheduledPost)
class ScheduledPostAdmin(admin.ModelAdmin):
    list_display = ("content", "publish_at", "is_published", "created_at")
    list_filter = ("is_published", "publish_at")
    search_fields = ("content__automobile__title",)
