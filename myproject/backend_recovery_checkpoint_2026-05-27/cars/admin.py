from django.contrib import admin, messages
from django import forms
from django.utils.html import format_html
from django.urls import path
from django.shortcuts import redirect
from common.cloudinary_utils import upload_image_to_cloudinary

from .models import (
    Car, MarketplaceListing, ModificationCategory, Modification, ModificationAssetTemplate,
    CarModification, VisualModProject, VisualModLayer, VisualModProjectSnapshot, VisualModProjectExport,
    CarPart, CarPartImage
)
from .models_groups import (
    FbGroup, CarGroupPost, FbAccount,
    GroupEngagementLog, GroupComplianceLog,
)
from .tasks import generate_marketing_content_task, publish_car_task
from .tasks_groups import build_daily_group_queue_task


# ----------------------------
# Admin Form (CRITICAL FIX)
# ----------------------------
class CarAdminForm(forms.ModelForm):
    class Meta:
        model = Car
        fields = "__all__"

    def clean_main_image(self):
        image = self.cleaned_data.get("main_image")

        if not image:
            return None

        try:
            return upload_image_to_cloudinary(image, folder="dhakawheels/cars")
        except Exception as exc:
            raise forms.ValidationError(str(exc))


# ----------------------------
# Admin Actions
# ----------------------------
@admin.action(description="Generate AI content")
def generate_ai(modeladmin, request, queryset):
    for car in queryset:
        generate_marketing_content_task.delay(car.id)
    messages.success(request, "AI generation started")


@admin.action(description="Publish to FB + IG")
def publish_cars(modeladmin, request, queryset):
    for car in queryset:
        publish_car_task.delay(car.id)
    messages.success(request, "Publishing started")


@admin.action(description="Build Group Posting Queue")
def build_group_queue(modeladmin, request, queryset):
    for car in queryset:
        if car.generated_post:
            build_daily_group_queue_task.delay(car.id)
            messages.success(request, f"Queue building started for {car.title}")
        else:
            messages.warning(request, f"{car.title} has no AI content yet")


# ----------------------------
# Car Admin
# ----------------------------
class CarModificationInline(admin.TabularInline):
    model = CarModification
    extra = 1


@admin.register(Car)
class CarAdmin(admin.ModelAdmin):
    form = CarAdminForm
    inlines = [CarModificationInline]

    list_display = (
        "id", "title", "brand", "model_name",
        "price", "publish_status", "created_at"
    )

    list_filter = ("brand", "publish_status")
    search_fields = ("title", "model_name", "chassis_number")

    readonly_fields = (
        "fb_post_id",
        "ig_post_id",
        "fb_video_id",
        "meta_catalog_item_id",
        "last_error",
        "created_at",
        "updated_at",
    )

    actions = [generate_ai, publish_cars, build_group_queue]


# ----------------------------
# FB Group Admin
# ----------------------------
@admin.register(FbGroup)
class FbGroupAdmin(admin.ModelAdmin):
    list_display = (
        "name", "category", "is_active", "health_status_badge",
        "health_score", "total_posts", "avg_clicks_per_post",
        "needs_warmup_display", "action_buttons",
    )
    list_filter = ("category", "is_active", "health_status", "created_at")
    search_fields = ("name", "url", "group_id")
    readonly_fields = ("health_score", "consecutive_zero_click_days", "total_posts", "total_clicks")

    fieldsets = (
        ("Group Info", {
            "fields": ("url", "name", "group_id", "category")
        }),
        ("Health & Status", {
            "fields": ("is_active", "health_status", "health_score", "avg_clicks_per_post")
        }),
        ("Warm-up", {
            "fields": ("warmup_engagements_required", "warmup_engagements_done", "last_user_engagement_at")
        }),
        ("Analytics", {
            "fields": ("total_posts", "total_clicks", "best_posting_hour", "consecutive_zero_click_days"),
            "classes": ("collapse",)
        }),
    )

    def health_status_badge(self, obj):
        colors = {
            "healthy": "#16a34a",
            "warning": "#f59e0b",
            "dead": "#dc2626",
            "blocked": "#7f1d1d",
        }
        return format_html(
            '<span style="background:{};color:white;padding:3px 8px;border-radius:3px;">{}</span>',
            colors.get(obj.health_status, "#666"),
            obj.get_health_status_display().upper(),
        )
    health_status_badge.short_description = "Health"

    def needs_warmup_display(self, obj):
        if obj.needs_warmup():
            return format_html(
                '<span style="background:#f59e0b;color:white;padding:3px 8px;border-radius:3px;">WARMUP NEEDED</span>'
            )
        return format_html(
            '<span style="background:#16a34a;color:white;padding:3px 8px;border-radius:3px;">READY</span>'
        )
    needs_warmup_display.short_description = "Warm-up"

    def action_buttons(self, obj):
        return format_html(
            '<a class="button" href="{}">View Posts</a>',
            f"/admin/cars/cargrouppost/?group__id={obj.id}",
        )
    action_buttons.short_description = "Actions"


# ----------------------------
# Car Group Post Admin
# ----------------------------
@admin.register(CarGroupPost)
class CarGroupPostAdmin(admin.ModelAdmin):
    list_display = (
        "car", "group", "status_badge", "variation_key",
        "scheduled_at", "posted_at", "clicks", "engagement_score",
    )
    list_filter = ("status", "variation_key", "group", "scheduled_at")
    search_fields = ("car__title", "group__name", "caption_variation")
    readonly_fields = ("posted_at", "attempted_at", "created_at", "updated_at")

    fieldsets = (
        ("Post Info", {
            "fields": ("car", "group", "caption_variation", "image_urls", "variation_key")
        }),
        ("Scheduling", {
            "fields": ("status", "scheduled_at", "attempted_at", "posted_at", "retry_after")
        }),
        ("Results", {
            "fields": ("fb_post_id", "post_url", "error_message", "assistant_note")
        }),
        ("Engagement", {
            "fields": ("clicks", "likes", "comments", "shares")
        }),
        ("Bot Info", {
            "fields": ("processed_by", "ip_address", "user_agent"),
            "classes": ("collapse",)
        }),
    )

    def status_badge(self, obj):
        colors = {
            "draft": "#6b7280",
            "scheduled": "#3b82f6",
            "assist_ready": "#8b5cf6",
            "warmup_required": "#f59e0b",
            "posted": "#16a34a",
            "skipped": "#6b7280",
            "failed": "#dc2626",
            "rate_limited": "#7f1d1d",
        }
        return format_html(
            '<span style="background:{};color:white;padding:3px 8px;border-radius:3px;">{}</span>',
            colors.get(obj.status, "#666"),
            obj.get_status_display().upper(),
        )
    status_badge.short_description = "Status"

    def engagement_score(self, obj):
        score = obj.likes + (obj.comments * 2) + (obj.shares * 3) + obj.clicks
        return format_html(
            '<span style="color:#3b82f6;font-weight:bold;">{}</span>',
            score,
        )
    engagement_score.short_description = "Engagement"

    actions = ["copy_post_for_group"]

    @admin.action(description="Copy Post for Group (Manual Fallback)")
    def copy_post_for_group(self, request, queryset):
        """Admin action to display manual copy fallback."""
        if queryset.count() != 1:
            messages.error(request, "Please select exactly one draft to copy.")
            return

        draft = queryset.first()
        messages.info(request, f"Manual copy ready for {draft.group.name}. Caption: {draft.caption_variation[:100]}...")


# ----------------------------
# FB Account Admin
# ----------------------------
@admin.register(FbAccount)
class FbAccountAdmin(admin.ModelAdmin):
    list_display = (
        "name", "username", "status_badge", "health_score",
        "total_posts", "success_rate", "last_used_at",
    )
    list_filter = ("status", "created_at")
    search_fields = ("name", "username")
    readonly_fields = ("total_posts", "total_success", "consecutive_failures", "created_at")

    fieldsets = (
        ("Account Info", {
            "fields": ("name", "username", "session_path", "proxy_url")
        }),
        ("Health", {
            "fields": ("status", "health_score", "consecutive_failures", "total_posts", "total_success")
        }),
        ("Quarantine", {
            "fields": ("quarantine_until", "ban_reason"),
            "classes": ("collapse",)
        }),
    )

    def status_badge(self, obj):
        colors = {
            "active": "#16a34a",
            "banned": "#dc2626",
            "quarantine": "#f59e0b",
            "suspended": "#7f1d1d",
        }
        return format_html(
            '<span style="background:{};color:white;padding:3px 8px;border-radius:3px;">{}</span>',
            colors.get(obj.status, "#666"),
            obj.get_status_display().upper(),
        )
    status_badge.short_description = "Status"

    def success_rate(self, obj):
        rate = (obj.total_success / max(obj.total_posts, 1)) * 100
        color = "#16a34a" if rate > 80 else "#f59e0b" if rate > 50 else "#dc2626"
        return format_html(
            '<span style="color:{};font-weight:bold;">{:.1f}%</span>',
            color, rate,
        )
    success_rate.short_description = "Success Rate"


# ----------------------------
# Engagement & Compliance Admin
# ----------------------------
@admin.register(GroupEngagementLog)
class GroupEngagementLogAdmin(admin.ModelAdmin):
    list_display = ("group", "engagement_type", "post_url", "created_at")
    list_filter = ("engagement_type", "created_at")
    search_fields = ("group__name", "post_url")


@admin.register(GroupComplianceLog)
class GroupComplianceLogAdmin(admin.ModelAdmin):
    list_display = ("event_type", "group", "account", "created_at")
    list_filter = ("event_type", "created_at")
    search_fields = ("group__name", "account__name")
    readonly_fields = ("group", "account", "event_type", "details", "ip_address", "user_agent", "created_at")

    def has_add_permission(self, request):
        return False


# ----------------------------
# Marketplace Listing Admin
# ----------------------------
@admin.register(MarketplaceListing)
class MarketplaceListingAdmin(admin.ModelAdmin):
    list_display = (
        "id", "car_title", "status_badge", "price_display",
        "scheduled_at", "posted_at", "retry_count"
    )
    list_filter = ("status", "scheduled_at", "created_at")
    search_fields = ("car__title", "title", "location")
    readonly_fields = (
        "marketplace_listing_id", "marketplace_url",
        "created_at", "updated_at", "posted_at"
    )

    fieldsets = (
        ("Listing Info", {
            "fields": ("car", "status", "title", "price", "description", "location")
        }),
        ("Media", {
            "fields": ("image_urls",)
        }),
        ("Vehicle Details", {
            "fields": ("vehicle_details",)
        }),
        ("Scheduling", {
            "fields": ("scheduled_at", "posted_at", "expires_at", "last_synced_at")
        }),
        ("Results", {
            "fields": ("marketplace_listing_id", "marketplace_url", "error_message")
        }),
        ("Retry", {
            "fields": ("retry_count", "max_retries")
        }),
    )

    actions = ["retry_listing"]

    def car_title(self, obj):
        return obj.car.title if obj.car else "-"
    car_title.short_description = "Car"

    def price_display(self, obj):
        if obj.price:
            return f"{obj.price}"
        return "-"
    price_display.short_description = "Price"

    def status_badge(self, obj):
        colors = {
            "draft": "#6b7280",
            "listing": "#3b82f6",
            "posted": "#16a34a",
            "sold": "#8b5cf6",
            "expired": "#f59e0b",
            "failed": "#dc2626",
        }
        return format_html(
            '<span style="background:{};color:white;padding:3px 8px;border-radius:3px;">{}</span>',
            colors.get(obj.status, "#666"),
            obj.get_status_display().upper(),
        )
    status_badge.short_description = "Status"

    @admin.action(description="Retry Failed Listing")
    def retry_listing(self, request, queryset):
        for listing in queryset:
            if listing.can_retry():
                listing.status = "listing"
                listing.error_message = ""
                listing.save()
                messages.success(request, f"Listing {listing.id} queued for retry")
            else:
                messages.warning(request, f"Listing {listing.id} exhausted retries")


@admin.register(ModificationCategory)
class ModificationCategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug")
    search_fields = ("name",)


class ModificationAssetTemplateInline(admin.TabularInline):
    model = ModificationAssetTemplate
    extra = 0
    fields = (
        "name",
        "asset_type",
        "file",
        "image_url",
        "asset_preview",
        "default_view",
        "anchor_key",
        "default_x",
        "default_y",
        "default_scale",
        "default_rotation",
        "default_z_index",
        "is_active",
    )
    readonly_fields = ("asset_preview",)

    def asset_preview(self, obj):
        if obj.file:
            return format_html('<img src="{}" style="max-width:120px;max-height:60px;border:1px solid #ddd;" />', obj.file.url)
        if obj.image_url:
            return format_html('<img src="{}" style="max-width:120px;max-height:60px;border:1px solid #ddd;" />', obj.image_url)
        return "-"
    asset_preview.short_description = "Preview"


@admin.register(Modification)
class ModificationAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "description")
    list_filter = ("category",)
    search_fields = ("name", "description")
    inlines = [ModificationAssetTemplateInline]


@admin.register(ModificationAssetTemplate)
class ModificationAssetTemplateAdmin(admin.ModelAdmin):
    list_display = (
        "id", "name", "modification", "asset_type", "asset_preview", "default_view", "anchor_key",
        "default_x", "default_y", "default_scale", "default_rotation", "is_active",
    )
    list_filter = ("asset_type", "default_view", "is_active", "modification__category")
    search_fields = ("name", "modification__name", "modification__category__name", "anchor_key")
    readonly_fields = ("asset_preview",)

    def asset_preview(self, obj):
        if obj.file:
            return format_html('<img src="{}" style="max-width:140px;max-height:70px;border:1px solid #ddd;" />', obj.file.url)
        if obj.image_url:
            return format_html('<img src="{}" style="max-width:140px;max-height:70px;border:1px solid #ddd;" />', obj.image_url)
        return "-"
    asset_preview.short_description = "Preview"


# ----------------------------
# Visual Modification Layer Admin
# ----------------------------
@admin.register(VisualModLayer)
class VisualModLayerAdmin(admin.ModelAdmin):
    list_display = ('car', 'project', 'asset_type', 'asset_file', 'asset_url', 'x_pos', 'y_pos', 'rotation', 'scale', 'color_hex', 'z_index', 'is_visible', 'is_locked', 'created_at')
    list_filter = ('asset_type', 'car')
    search_fields = ('car__title', 'asset_file', 'asset_url', 'color_hex')
    list_editable = ('asset_type', 'asset_file', 'asset_url', 'x_pos', 'y_pos', 'rotation', 'scale', 'color_hex', 'z_index', 'is_visible', 'is_locked')
    readonly_fields = ('created_at', 'updated_at')

    def asset_file_preview(self, obj):
        if obj.asset_file:
            return format_html('<img src="{}" width="100" height="auto"/>', obj.asset_file.url)
        elif obj.asset_url:
            return format_html('<img src="{}" width="100" height="auto"/>', obj.asset_url)
        return "No Asset"
    asset_file_preview.short_description = "Asset Preview"

    def asset_type_display(self, obj):
        return dict(VisualModLayer.ASSET_TYPE_CHOICES).get(obj.asset_type, obj.asset_type)
    asset_type_display.short_description = "Asset Type"


@admin.register(VisualModProject)
class VisualModProjectAdmin(admin.ModelAdmin):
    list_display = ("id", "car", "name", "view_type", "status", "created_by", "updated_at")
    list_filter = ("status", "view_type")
    search_fields = ("name", "car__title")


@admin.register(VisualModProjectSnapshot)
class VisualModProjectSnapshotAdmin(admin.ModelAdmin):
    list_display = ("id", "project", "name", "created_by", "created_at")
    list_filter = ("project",)
    search_fields = ("name", "project__name", "project__car__title")
    readonly_fields = ("layer_state",)


@admin.register(VisualModProjectExport)
class VisualModProjectExportAdmin(admin.ModelAdmin):
    list_display = ("id", "project", "image_file", "created_by", "created_at")
    list_filter = ("project",)
    search_fields = ("project__name", "project__car__title")

# ----------------------------
# Disclaimer
# ----------------------------
admin.site.index_title = "Dhaka Wheels Admin"
admin.site.site_header = "Dhaka Wheels Administration"
admin.site.site_title = "Dhaka Wheels Admin"

# Add disclaimer to admin index
original_index = admin.site.index

def index_with_disclaimer(request, extra_context=None):
    extra_context = extra_context or {}
    extra_context["title"] = "Dhaka Wheels Admin"
    extra_context["disclaimer"] = (
        "This tool assists with drafting posts. You must manually click Post "
        "and comply with Facebook's Community Standards."
    )
    return original_index(request, extra_context=extra_context)

admin.site.index = index_with_disclaimer
    

class CarPartImageInline(admin.TabularInline):
    model = CarPartImage
    extra = 0


@admin.register(CarPart)
class CarPartAdmin(admin.ModelAdmin):
    list_display = ("name", "slug")
    inlines = [CarPartImageInline]


@admin.register(CarPartImage)
class CarPartImageAdmin(admin.ModelAdmin):
    list_display = ("car_part", "source_url", "created_at")



