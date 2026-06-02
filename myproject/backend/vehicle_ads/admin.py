# vehicle_ads/admin.py

from django.contrib import admin, messages
from django.shortcuts import redirect
from django.urls import path
from django import forms
from django.utils.html import format_html
from django.urls import reverse
from common.admin_buttons import ChangeFormButtonsMixin
from .models import VehicleAd, VehicleAdStatus
try:
    from .tasks import generate_ad_task
except Exception:
    generate_ad_task = None
from .services.facebook_publisher import (
    publish_ad_to_facebook,
    FacebookPublisherError,
)
from .services.ad_generator import generate_ad
import csv
import io



# =========================================================
# 🔥 CUSTOM FORM (CSV IMPORT)
# =========================================================

class CSVImportForm(forms.Form):
    csv_file = forms.FileField()


# =========================================================
# 🔥 ADMIN ACTIONS (CLEAN + SAFE)
# =========================================================

@admin.action(description="Generate")
def generate_ads(modeladmin, request, queryset):
    if generate_ad_task is None:
        modeladmin.message_user(
            request,
            "Task queue dependencies are unavailable in this environment.",
            level=messages.ERROR,
        )
        return

    queued = 0

    for ad in queryset:
        if ad.status in [VehicleAdStatus.PROCESSING]:
            continue

        generate_ad_task.delay(ad.id)
        queued += 1

    modeladmin.message_user(
        request,
        f"{queued} ad(s) queued for generation.",
        level=messages.SUCCESS,
    )


@admin.action(description="Publish")
def publish_ads(modeladmin, request, queryset):
    success = 0
    skipped = 0

    for ad in queryset:
        if ad.status != VehicleAdStatus.GENERATED:
            skipped += 1
            continue

        try:
            fb_id = publish_ad_to_facebook(ad)
            ad.mark_published(fb_id)
            success += 1

        except FacebookPublisherError as e:
            modeladmin.message_user(
                request,
                f"FB error (Ad #{ad.id}): {e}",
                level=messages.ERROR,
            )

        except Exception as e:
            modeladmin.message_user(
                request,
                f"Unexpected error (Ad #{ad.id}): {e}",
                level=messages.ERROR,
            )

    if success:
        modeladmin.message_user(
            request,
            f"✅ {success} ad(s) published.",
            level=messages.SUCCESS,
        )

    if skipped:
        modeladmin.message_user(
            request,
            f"⚠️ {skipped} skipped (not in GENERATED state).",
            level=messages.WARNING,
        )


@admin.action(description="Generate + Publish")
def generate_and_publish_ads(modeladmin, request, queryset):
    success = 0
    for ad in queryset:
        try:
            generate_ad(ad)
            if ad.status == VehicleAdStatus.GENERATED:
                fb_id = publish_ad_to_facebook(ad)
                ad.mark_published(fb_id)
                success += 1
        except Exception as exc:
            modeladmin.message_user(
                request,
                f"Failed generate/publish for Ad #{ad.id}: {exc}",
                level=messages.ERROR,
            )

    if success:
        modeladmin.message_user(
            request,
            f"✅ {success} ad(s) generated and published.",
            level=messages.SUCCESS,
        )


# =========================================================
# 🔥 ADMIN CLASS
# =========================================================

@admin.register(VehicleAd)
class VehicleAdAdmin(ChangeFormButtonsMixin, admin.ModelAdmin):

    # 🔹 LIST VIEW (VERY IMPORTANT)
    list_display = (
        "id",
        "input_type",
        "model",
        "year",
        "price",
        "status_badge",
        "has_media",
        "quick_actions",
        "created_at",
    )

    list_filter = ("status", "input_type", "year", "created_at")
    search_fields = ("model", "vehicle_code", "raw_vehicle_text", "location")
    ordering = ("-created_at",)

    actions = [generate_ads, publish_ads, generate_and_publish_ads]

    readonly_fields = (
        "created_at",
        "updated_at",
        "facebook_post_id",
        "status",
        "error_message",
        "preview_image",
        "preview_audio",
    )

    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path("<int:ad_id>/generate/", self.admin_site.admin_view(self.generate_view), name="vehicle_ads_vehiclead_generate"),
            path("<int:ad_id>/publish/", self.admin_site.admin_view(self.publish_view), name="vehicle_ads_vehiclead_publish"),
            path("<int:ad_id>/generate-publish/", self.admin_site.admin_view(self.generate_publish_view), name="vehicle_ads_vehiclead_generate_publish"),
            path("<int:ad_id>/preview/", self.admin_site.admin_view(self.preview_post), name="vehicle_ads_vehiclead_preview"),
            path("<int:ad_id>/regenerate/", self.admin_site.admin_view(self.regenerate_section), name="vehicle_ads_vehiclead_regenerate"),
            path("import-csv/", self.admin_site.admin_view(self.import_csv), name="vehicle_ads_vehiclead_import_csv"),
        ]
        return custom_urls + urls

    def get_changeform_buttons(self, request, obj=None):
        if not obj:
            return []
        return [
            {"label": "Generate", "url": reverse("admin:vehicle_ads_vehiclead_generate", args=[obj.pk]), "class": "historylink"},
            {"label": "Publish", "url": reverse("admin:vehicle_ads_vehiclead_publish", args=[obj.pk]), "class": "deletelink"},
            {"label": "Generate + Publish", "url": reverse("admin:vehicle_ads_vehiclead_generate_publish", args=[obj.pk]), "class": "deletelink"},
            {"label": "Preview", "url": reverse("admin:vehicle_ads_vehiclead_preview", args=[obj.pk]), "class": "historylink"},
            {"label": "Regenerate Boost", "url": reverse("admin:vehicle_ads_vehiclead_regenerate", args=[obj.pk]), "class": "historylink"},
        ]

    def quick_actions(self, obj):
        gen_url = reverse("admin:vehicle_ads_vehiclead_generate", args=[obj.pk])
        pub_url = reverse("admin:vehicle_ads_vehiclead_publish", args=[obj.pk])
        return format_html(
            '<a class="button" href="{}">Gen</a>&nbsp;'
            '<a class="button" href="{}">Pub</a>',
            gen_url, pub_url
        )
    quick_actions.short_description = "Actions"

    def generate_view(self, request, ad_id):
        ad = VehicleAd.objects.get(pk=ad_id)
        generate_ad_task.delay(ad.id)
        self.message_user(request, "Generation queued.", level=messages.SUCCESS)
        return redirect(f"../../{ad_id}/change/")

    def publish_view(self, request, ad_id):
        ad = VehicleAd.objects.get(pk=ad_id)
        fb_id = publish_ad_to_facebook(ad)
        ad.mark_published(fb_id)
        self.message_user(request, "Published.", level=messages.SUCCESS)
        return redirect(f"../../{ad_id}/change/")

    def generate_publish_view(self, request, ad_id):
        ad = VehicleAd.objects.get(pk=ad_id)
        generate_ad(ad)
        fb_id = publish_ad_to_facebook(ad)
        ad.mark_published(fb_id)
        self.message_user(request, "Generated and published.", level=messages.SUCCESS)
        return redirect(f"../../{ad_id}/change/")

    # =====================================================
    # 🔥 ACTIONS
    # =====================================================

    def generate_ads(self, request, queryset):
        for ad in queryset:
            generate_ad_task.delay(ad.id)

        self.message_user(request, "Generation started (async).")

    generate_ads.short_description = "🚀 Generate Ads"

    def publish_ads(self, request, queryset):
        success = 0

        for ad in queryset:
            if ad.status != VehicleAdStatus.GENERATED:
                continue

            try:
                fb_id = publish_ad_to_facebook(ad)
                ad.mark_published(fb_id)
                success += 1
            except Exception as e:
                self.message_user(request, str(e), level=messages.ERROR)

        self.message_user(request, f"{success} ads published.")

    publish_ads.short_description = "📤 Publish Ads"

    # =====================================================
    # 🔥 CUSTOM BUTTONS (URL ROUTES)
    # =====================================================

    def get_urls(self):
        urls = super().get_urls()

        custom_urls = [
            path(
                "preview/<int:ad_id>/",
                self.admin_site.admin_view(self.preview_post),
                name="vehiclead-preview",
            ),
            path(
                "regenerate/<int:ad_id>/",
                self.admin_site.admin_view(self.regenerate_section),
                name="vehiclead-regenerate",
            ),
            path(
                "import-csv/",
                self.admin_site.admin_view(self.import_csv),
                name="vehiclead-import-csv",
            ),
        ]

        return custom_urls + urls

    # =====================================================
    # 🔥 PREVIEW POST (BEFORE PUBLISH)
    # =====================================================

    def preview_post(self, request, ad_id):
        ad = VehicleAd.objects.get(pk=ad_id)

        content = f"""
        <h2>Preview Post</h2>
        <p>{ad.generated_main_post}</p>
        <hr>
        <b>Hashtags:</b> {" ".join(ad.hashtags or [])}
        """

        return admin.site.each_context(request) or content

    # =====================================================
    # 🔥 REGENERATE SPECIFIC SECTION
    # =====================================================

    def regenerate_section(self, request, ad_id):
        from .services.ai_service import generate_ad_content

        ad = VehicleAd.objects.get(pk=ad_id)

        content = generate_ad_content(
            {
                "model": ad.model,
                "year": ad.year,
                "price": ad.price,
            },
            ad.raw_vehicle_text,
        )

        ad.facebook_boost_ad = content.get("facebook_boost_ad", "")
        ad.save()

        self.message_user(request, "Boost ad regenerated only.")

        return redirect(f"/admin/vehicle_ads/vehiclead/{ad_id}/change/")

    # =====================================================
    # 🔥 CSV IMPORT (100+ CARS)
    # =====================================================

    def import_csv(self, request):
        if request.method == "POST":
            csv_file = request.FILES["csv_file"]

            decoded = csv_file.read().decode("utf-8")
            io_string = io.StringIO(decoded)
            reader = csv.DictReader(io_string)

            count = 0

            for row in reader:
                VehicleAd.objects.create(
                    raw_vehicle_text=row.get("text", ""),
                    input_type="text",
                )
                count += 1

            self.message_user(request, f"{count} ads imported.")
            return redirect("../")

        form = CSVImportForm()
        return admin.site.each_context(request) or form

    # =========================================================
    # 🔥 CUSTOM DISPLAY HELPERS
    # =========================================================

    def status_badge(self, obj):
        color_map = {
            "pending": "gray",
            "processing": "orange",
            "generated": "blue",
            "published": "green",
            "failed": "red",
        }
        color = color_map.get(obj.status, "black")

        return format_html(
            '<span style="color:white;background:{};padding:3px 8px;border-radius:5px;">{}</span>',
            color,
            obj.status.upper(),
        )

    status_badge.short_description = "Status"

    def has_media(self, obj):
        return "✅" if obj.image or obj.audio else "—"

    has_media.short_description = "Media"

    def preview_image(self, obj):
        if obj.image:
            return format_html(
                '<img src="{}" width="200" style="border-radius:8px;" />',
                obj.image.url,
            )
        return "No image"

    def preview_audio(self, obj):
        if obj.audio:
            return format_html(
                '<audio controls><source src="{}"></audio>',
                obj.audio.url,
            )
        return "No audio"

    # =========================================================
    # 🔥 FIELD ORGANIZATION (VERY CLEAN UI)
    # =========================================================

    fieldsets = (

        ("📥 INPUT", {
            "fields": (
                "input_type",
                "raw_vehicle_text",
                "image",
                "preview_image",
                "audio",
                "preview_audio",
                "extracted_text",
            )
        }),

        ("🚗 EXTRACTED VEHICLE DATA", {
            "fields": (
                "vehicle_code",
                "model",
                "grade",
                "year",
                "engine",
                "transmission",
                "mileage",
                "color",
                "seating",
                "auction_grade",
                "price",
                "contact_phone",
                "location",
                "features",
                "services",
            )
        }),

        ("🧠 GENERATED CONTENT", {
            "fields": (
                "generated_main_post",
                "facebook_boost_ad",
                "headline_options",
                "engagement_strategy",
                "video_script",
                "seo_keywords",
                "hashtags",
            )
        }),

        ("📤 FACEBOOK", {
            "fields": ("facebook_post_id",)
        }),

        ("⚙️ WORKFLOW", {
            "fields": (
                "status",
                "error_message",
                "created_by",
                "created_at",
                "updated_at",
            )
        }),
    )








'''
# vehicle_ads/admin.py
from django.contrib import admin, messages

from .models import VehicleAd, VehicleAdStatus
from .services.ad_generator import generate_ad
from .services.facebook_publisher import FacebookPublisherError, publish_ad_to_facebook
from .tasks import generate_ad_task


@admin.action(description="Generate selected ads")
def generate_selected_ads(modeladmin, request, queryset):
    success_count = 0

    for ad in queryset:
        try:
            generate_ad(ad)
            success_count += 1
        except Exception as exc:
            modeladmin.message_user(
                request,
                f"Failed to generate ad #{ad.pk}: {exc}",
                level=messages.ERROR,
            )

    if success_count:
        modeladmin.message_user(
            request,
            f"Successfully generated {success_count} ad(s).",
            level=messages.SUCCESS,
        )


@admin.action(description="Publish selected ads")
def publish_selected_ads(modeladmin, request, queryset):
    success_count = 0

    for ad in queryset:
        if ad.status != VehicleAdStatus.GENERATED:
            modeladmin.message_user(
                request,
                f"Skipped ad #{ad.pk}: status is '{ad.status}', must be 'generated'.",
                level=messages.WARNING,
            )
            continue

        try:
            fb_post_id = publish_ad_to_facebook(ad)
            ad.mark_published(fb_post_id)
            success_count += 1
        except FacebookPublisherError as exc:
            modeladmin.message_user(
                request,
                f"Facebook publish failed for ad #{ad.pk}: {exc}",
                level=messages.ERROR,
            )
        except Exception as exc:
            modeladmin.message_user(
                request,
                f"Unexpected publish error for ad #{ad.pk}: {exc}",
                level=messages.ERROR,
            )

    if success_count:
        modeladmin.message_user(
            request,
            f"Successfully published {success_count} ad(s).",
            level=messages.SUCCESS,
        )


@admin.action(description="Generate via Celery")
def generate_async(modeladmin, request, queryset):
    from .tasks import generate_ad_async

    for ad in queryset:
        generate_ad_async.delay(ad.pk)




@admin.action(description="Generate (AI)")
def generate_ads(modeladmin, request, queryset):
    for ad in queryset:
        generate_ad_task.delay(ad.id)


@admin.action(description="Publish to Facebook")
def publish_ads(modeladmin, request, queryset):
    for ad in queryset:
        if ad.status == "generated":
            fb_id = publish_ad_to_facebook(ad)
            ad.mark_published(fb_id)





@admin.register(VehicleAd)
class VehicleAdAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "model",
        "grade",
        "year",
        "price",
        "status",
        "created_by",
        "created_at",
    )
    list_filter = ("status", "year", "created_at", "updated_at")
    search_fields = (
        "model",
        "grade",
        "vehicle_code",
        "price",
        "contact_phone",
        "location",
        "raw_vehicle_text",
    )
    readonly_fields = ("created_at", "updated_at", "facebook_post_id")
    # actions = [generate_selected_ads, publish_selected_ads]
    actions = [generate_ads, publish_ads]

    fields = (
        "input_type",
        "raw_vehicle_text",
        "image",
        "audio",
        "extracted_text",

        "model",
        "year",
        "price",

        "generated_main_post",
        "facebook_boost_ad",

        "status",
        "facebook_post_id",
    )

    fieldsets = (
        ("Raw Input", {
            "fields": ("raw_vehicle_text",)
        }),
        ("Extracted Vehicle Data", {
            "fields": (
                "vehicle_code",
                "model",
                "grade",
                "year",
                "engine",
                "transmission",
                "mileage",
                "color",
                "seating",
                "auction_grade",
                "price",
                "contact_phone",
                "location",
                "features",
                "services",
            )
        }),
        ("Generated Marketing Content", {
            "fields": (
                "generated_main_post",
                "facebook_boost_ad",
                "headline_options",
                "engagement_strategy",
                "video_script",
                "seo_keywords",
                "hashtags",
            )
        }),
        ("Facebook", {
            "fields": ("facebook_post_id",)
        }),
        ("Workflow", {
            "fields": (
                "status",
                "error_message",
                "created_by",
                "created_at",
                "updated_at",
            )
        }),
    )
'''

