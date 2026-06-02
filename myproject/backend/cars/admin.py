from django.contrib import admin, messages
from django import forms
from django.utils.html import format_html
from django.urls import path, reverse
from django.shortcuts import redirect
from django.http import JsonResponse
from common.cloudinary_utils import upload_image_to_cloudinary
from common.admin_buttons import ChangeFormButtonsMixin

from .models import (
    Car, MarketplaceListing, ModificationCategory, Modification, ModificationAssetTemplate,
    CarModification, VisualModProject, VisualModLayer, VisualModProjectSnapshot, VisualModProjectExport,
    CarPart, CarPartImage
)
from .models_groups import (
    FbGroup, CarGroupPost, FbAccount,
    GroupEngagementLog, GroupComplianceLog,
)
from .tasks import (
    generate_marketing_content_task,
    publish_car_task,
    sync_catalog_task,
    generate_car_story_image_task,
    generate_car_product_image_task,
    generate_car_reel_task,
    generate_car_cinematic_video_task,
    generate_car_built_cinematic_reel_task,
)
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
@admin.action(description="Generate AI")
def generate_ai(modeladmin, request, queryset):
    for car in queryset:
        generate_marketing_content_task.delay(car.id)
    messages.success(request, "AI generation started")


@admin.action(description="Story image")
def generate_story_image(modeladmin, request, queryset):
    for car in queryset:
        generate_car_story_image_task.delay(car.id)
    messages.success(request, "Story image generation started")


@admin.action(description="Product image")
def generate_product_image(modeladmin, request, queryset):
    for car in queryset:
        generate_car_product_image_task.delay(car.id)
    messages.success(request, "Product image generation started")


@admin.action(description="Reel")
def generate_reel(modeladmin, request, queryset):
    for car in queryset:
        generate_car_reel_task.delay(car.id)
    messages.success(request, "Reel generation started")


@admin.action(description="Cinematic")
def generate_cinematic(modeladmin, request, queryset):
    for car in queryset:
        generate_car_cinematic_video_task.delay(car.id)
    messages.success(request, "Cinematic video generation started")


@admin.action(description="Built reel")
def generate_built_cinematic(modeladmin, request, queryset):
    for car in queryset:
        generate_car_built_cinematic_reel_task.delay(car.id)
    messages.success(request, "Built cinematic reel generation started")


@admin.action(description="Publish")
def publish_cars(modeladmin, request, queryset):
    for car in queryset:
        publish_car_task.delay(car.id)
    messages.success(request, "Publishing started")


@admin.action(description="Sync catalog")
def sync_catalog(modeladmin, request, queryset):
    for car in queryset:
        sync_catalog_task.delay(car.id)
    messages.success(request, "Catalog sync started")


@admin.action(description="Group queue")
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
class CarAdmin(ChangeFormButtonsMixin, admin.ModelAdmin):
    form = CarAdminForm
    inlines = [CarModificationInline]

    list_display = (
        "id", "title", "brand", "model_name",
        "price", "publish_status", "quick_actions", "created_at"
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

    actions = [
        generate_ai,
        generate_story_image,
        generate_product_image,
        generate_reel,
        generate_cinematic,
        generate_built_cinematic,
        publish_cars,
        sync_catalog,
        build_group_queue,
    ]

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path("<int:object_id>/generate-ai/", self.admin_site.admin_view(self.generate_ai_view), name="cars_car_generate_ai"),
            path("<int:object_id>/generate-story-image/", self.admin_site.admin_view(self.generate_story_image_view), name="cars_car_generate_story_image"),
            path("<int:object_id>/generate-product-image/", self.admin_site.admin_view(self.generate_product_image_view), name="cars_car_generate_product_image"),
            path("<int:object_id>/generate-reel/", self.admin_site.admin_view(self.generate_reel_view), name="cars_car_generate_reel"),
            path("<int:object_id>/generate-cinematic/", self.admin_site.admin_view(self.generate_cinematic_view), name="cars_car_generate_cinematic"),
            path("<int:object_id>/generate-built-cinematic/", self.admin_site.admin_view(self.generate_built_cinematic_view), name="cars_car_generate_built_cinematic"),
            path("<int:object_id>/publish/", self.admin_site.admin_view(self.publish_view), name="cars_car_publish"),
            path("<int:object_id>/sync-catalog/", self.admin_site.admin_view(self.sync_catalog_view), name="cars_car_sync_catalog"),
            path("<int:object_id>/build-group-queue/", self.admin_site.admin_view(self.build_group_queue_view), name="cars_car_build_group_queue"),
        ]
        return custom_urls + urls

    def get_changeform_buttons(self, request, obj=None):
        if not obj:
            return []
        return [
            {"label": "Generate AI", "url": reverse("admin:cars_car_generate_ai", args=[obj.pk]), "class": "historylink"},
            {"label": "Story Image", "url": reverse("admin:cars_car_generate_story_image", args=[obj.pk]), "class": "historylink"},
            {"label": "Product Image", "url": reverse("admin:cars_car_generate_product_image", args=[obj.pk]), "class": "historylink"},
            {"label": "Reel", "url": reverse("admin:cars_car_generate_reel", args=[obj.pk]), "class": "historylink"},
            {"label": "Cinematic", "url": reverse("admin:cars_car_generate_cinematic", args=[obj.pk]), "class": "historylink"},
            {"label": "Built Reel", "url": reverse("admin:cars_car_generate_built_cinematic", args=[obj.pk]), "class": "historylink"},
            {"label": "Publish", "url": reverse("admin:cars_car_publish", args=[obj.pk]), "class": "deletelink"},
            {"label": "Sync Catalog", "url": reverse("admin:cars_car_sync_catalog", args=[obj.pk]), "class": "historylink"},
            {"label": "Group Queue", "url": reverse("admin:cars_car_build_group_queue", args=[obj.pk]), "class": "historylink"},
        ]

    def quick_actions(self, obj):
        gen_url = reverse("admin:cars_car_generate_ai", args=[obj.pk])
        pub_url = reverse("admin:cars_car_publish", args=[obj.pk])
        return format_html(
            '<a class="button" href="{}">Generate</a>&nbsp;'
            '<a class="button" href="{}">Publish</a>',
            gen_url, pub_url
        )
    quick_actions.short_description = "Quick Actions"

    def _redirect_change(self, object_id):
        return redirect(f"../../{object_id}/change/")

    def generate_ai_view(self, request, object_id):
        car = self.get_object(request, object_id)
        generate_marketing_content_task.delay(car.id)
        self.message_user(request, "AI generation queued.", level=messages.SUCCESS)
        return self._redirect_change(object_id)

    def generate_story_image_view(self, request, object_id):
        car = self.get_object(request, object_id)
        generate_car_story_image_task.delay(car.id)
        self.message_user(request, "Story image queued.", level=messages.SUCCESS)
        return self._redirect_change(object_id)

    def generate_product_image_view(self, request, object_id):
        car = self.get_object(request, object_id)
        generate_car_product_image_task.delay(car.id)
        self.message_user(request, "Product image queued.", level=messages.SUCCESS)
        return self._redirect_change(object_id)

    def generate_reel_view(self, request, object_id):
        car = self.get_object(request, object_id)
        generate_car_reel_task.delay(car.id)
        self.message_user(request, "Reel queued.", level=messages.SUCCESS)
        return self._redirect_change(object_id)

    def generate_cinematic_view(self, request, object_id):
        car = self.get_object(request, object_id)
        generate_car_cinematic_video_task.delay(car.id)
        self.message_user(request, "Cinematic video queued.", level=messages.SUCCESS)
        return self._redirect_change(object_id)

    def generate_built_cinematic_view(self, request, object_id):
        car = self.get_object(request, object_id)
        generate_car_built_cinematic_reel_task.delay(car.id)
        self.message_user(request, "Built cinematic reel queued.", level=messages.SUCCESS)
        return self._redirect_change(object_id)

    def publish_view(self, request, object_id):
        car = self.get_object(request, object_id)
        publish_car_task.delay(car.id)
        self.message_user(request, "Publish queued.", level=messages.SUCCESS)
        return self._redirect_change(object_id)

    def sync_catalog_view(self, request, object_id):
        car = self.get_object(request, object_id)
        sync_catalog_task.delay(car.id)
        self.message_user(request, "Catalog sync queued.", level=messages.SUCCESS)
        return self._redirect_change(object_id)

    def build_group_queue_view(self, request, object_id):
        car = self.get_object(request, object_id)
        build_group_queue.delay(car.id)
        self.message_user(request, "Group queue build queued.", level=messages.SUCCESS)
        return self._redirect_change(object_id)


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
class MarketplaceListingAdmin(ChangeFormButtonsMixin, admin.ModelAdmin):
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

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path("<int:object_id>/retry/", self.admin_site.admin_view(self.retry_view), name="cars_marketplacelisting_retry"),
        ]
        return custom_urls + urls

    def get_changeform_buttons(self, request, obj=None):
        if not obj:
            return []
        return [
            {"label": "Retry Listing", "url": reverse("admin:cars_marketplacelisting_retry", args=[obj.pk]), "class": "deletelink"},
        ]

    def _redirect_change(self, object_id):
        return redirect(f"../../{object_id}/change/")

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

    def retry_view(self, request, object_id):
        listing = self.get_object(request, object_id)
        if listing and listing.can_retry():
            listing.status = "listing"
            listing.error_message = ""
            listing.save(update_fields=["status", "error_message", "updated_at"])
            self.message_user(request, "Listing queued for retry.", level=messages.SUCCESS)
        else:
            self.message_user(request, "Listing cannot be retried.", level=messages.WARNING)
        return self._redirect_change(object_id)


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
class VisualModProjectAdmin(ChangeFormButtonsMixin, admin.ModelAdmin):
    list_display = ("id", "car", "name", "view_type", "status", "created_by", "updated_at")
    list_filter = ("status", "view_type")
    search_fields = ("name", "car__title")

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path("<int:object_id>/snapshot/", self.admin_site.admin_view(self.snapshot_view), name="cars_visualmodproject_snapshot"),
        ]
        return custom_urls + urls

    def get_changeform_buttons(self, request, obj=None):
        if not obj:
            return []
        return [
            {"label": "Create Snapshot", "url": reverse("admin:cars_visualmodproject_snapshot", args=[obj.pk]), "class": "historylink"},
        ]

    def _redirect_change(self, object_id):
        return redirect(f"../../{object_id}/change/")

    def snapshot_view(self, request, object_id):
        project = self.get_object(request, object_id)
        layers = project.layers.order_by("z_index", "created_at")
        layer_state = [
            {
                "id": layer.id,
                "asset_type": layer.asset_type,
                "asset_url": layer.asset_url,
                "x_pos": layer.x_pos,
                "y_pos": layer.y_pos,
                "rotation": layer.rotation,
                "scale": layer.scale,
                "z_index": layer.z_index,
                "color_hex": layer.color_hex,
                "is_visible": layer.is_visible,
                "is_locked": layer.is_locked,
            }
            for layer in layers
        ]
        VisualModProjectSnapshot.objects.create(
            project=project,
            name=f"{project.name} snapshot",
            layer_state=layer_state,
            base_color_hex=project.base_color_hex,
            created_by=request.user if request.user.is_authenticated else None,
        )
        self.message_user(request, "Snapshot created.", level=messages.SUCCESS)
        return self._redirect_change(object_id)


@admin.register(VisualModProjectSnapshot)
class VisualModProjectSnapshotAdmin(ChangeFormButtonsMixin, admin.ModelAdmin):
    list_display = ("id", "project", "name", "created_by", "created_at")
    list_filter = ("project",)
    search_fields = ("name", "project__name", "project__car__title")
    readonly_fields = ("layer_state",)

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path("<int:object_id>/restore/", self.admin_site.admin_view(self.restore_view), name="cars_visualmodprojectsnapshot_restore"),
            path("<int:object_id>/diff/", self.admin_site.admin_view(self.diff_view), name="cars_visualmodprojectsnapshot_diff"),
        ]
        return custom_urls + urls

    def get_changeform_buttons(self, request, obj=None):
        if not obj:
            return []
        return [
            {"label": "Restore", "url": reverse("admin:cars_visualmodprojectsnapshot_restore", args=[obj.pk]), "class": "deletelink"},
            {"label": "Diff", "url": reverse("admin:cars_visualmodprojectsnapshot_diff", args=[obj.pk]), "class": "historylink"},
        ]

    def _redirect_change(self, object_id):
        return redirect(f"../../{object_id}/change/")

    def restore_view(self, request, object_id):
        snapshot = self.get_object(request, object_id)
        project = snapshot.project
        existing = list(project.layers.all())
        by_id = {layer.id: layer for layer in existing}
        seen = set()

        for item in snapshot.layer_state or []:
            layer_id = item.get("id")
            if layer_id and layer_id in by_id:
                layer = by_id[layer_id]
                layer.asset_type = item.get("asset_type", layer.asset_type)
                layer.asset_url = item.get("asset_url", layer.asset_url)
                layer.x_pos = item.get("x_pos", layer.x_pos)
                layer.y_pos = item.get("y_pos", layer.y_pos)
                layer.rotation = item.get("rotation", layer.rotation)
                layer.scale = item.get("scale", layer.scale)
                layer.z_index = item.get("z_index", layer.z_index)
                layer.color_hex = item.get("color_hex", layer.color_hex)
                layer.is_visible = item.get("is_visible", layer.is_visible)
                layer.is_locked = item.get("is_locked", layer.is_locked)
                layer.save()
                seen.add(layer.id)
            else:
                new_layer = VisualModLayer.objects.create(
                    car=project.car,
                    project=project,
                    asset_type=item.get("asset_type", "sticker"),
                    asset_url=item.get("asset_url", ""),
                    x_pos=item.get("x_pos", 0),
                    y_pos=item.get("y_pos", 0),
                    rotation=item.get("rotation", 0),
                    scale=item.get("scale", 1.0),
                    z_index=item.get("z_index", 0),
                    color_hex=item.get("color_hex"),
                    is_visible=item.get("is_visible", True),
                    is_locked=item.get("is_locked", False),
                )
                seen.add(new_layer.id)

        for layer in existing:
            if layer.id not in seen:
                layer.delete()

        project.base_color_hex = snapshot.base_color_hex or project.base_color_hex
        project.save(update_fields=["base_color_hex", "updated_at"])
        self.message_user(request, "Snapshot restored.", level=messages.SUCCESS)
        return self._redirect_change(object_id)

    def diff_view(self, request, object_id):
        snapshot = self.get_object(request, object_id)
        project = snapshot.project
        current_layers = list(project.layers.all())
        current_by_id = {layer.id: layer for layer in current_layers}
        snap_by_id = {item.get("id"): item for item in (snapshot.layer_state or []) if item.get("id")}

        changed = 0
        added = 0
        removed = 0

        for layer in current_layers:
            if layer.id not in snap_by_id:
                removed += 1
                continue
            s = snap_by_id[layer.id]
            if (
                layer.x_pos != s.get("x_pos")
                or layer.y_pos != s.get("y_pos")
                or layer.scale != s.get("scale")
                or layer.rotation != s.get("rotation")
                or layer.z_index != s.get("z_index")
                or layer.is_visible != s.get("is_visible", True)
                or layer.is_locked != s.get("is_locked", False)
                or (layer.asset_url or "") != (s.get("asset_url") or "")
            ):
                changed += 1

        for sid in snap_by_id:
            if sid not in current_by_id:
                added += 1

        return JsonResponse(
            {
                "project_layer_count": len(current_layers),
                "snapshot_layer_count": len(snapshot.layer_state or []),
                "added": added,
                "removed": removed,
                "changed": changed,
            }
        )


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
