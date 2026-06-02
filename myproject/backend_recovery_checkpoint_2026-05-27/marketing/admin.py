# marketing/admin.py
"""
Car Earth — Django Admin
────────────────────────────────────────────────────────────────────────────
WORKFLOW:
  1. Add Product (with images via upload or URL)
  2. Run "✍️ Generate ALL Drafts" action on Product list
  3. Open each draft, review AI content, edit if needed
  4. Click ▶ Publish (green button) or bulk "▶ Publish selected"
  5. For reels: add video_url BEFORE publishing

All content is grouped and shown by product (via list_select_related + filters).
Slug format: toyota-harrier-2021-post-00, -story-01, -reel-00, -ad-00, -listing-00
"""

from django.contrib import admin
from django.urls import reverse
from django.utils.html import format_html
from django.utils import timezone

from .models import (
    FacebookPage, Product, ProductImage, GeneratedPost, PostImage,
    AdAccount, AdCampaign,
    FacebookStory, FacebookReel, BannerVideo,
    FacebookCatalog, CatalogListing,
    FacebookGroup, GroupPostQueue,
)
from .tasks import (
    generate_post_only, generate_and_publish_post, publish_post_to_facebook,
    regenerate_post_new_version,
    generate_story_draft, publish_facebook_story, regenerate_story_new_version,
    generate_reel_draft, publish_facebook_reel, regenerate_reel_new_version,
    generate_banner_video, publish_banner_video,
    generate_review, generate_alt_text_for_product,
    sync_catalog_listing, sync_all_catalog_listings,
    create_catalog_listing_for_product,
    queue_groups_for_product,
    full_content_blast,
)
from .services.groups_service import GroupsService


# ─── Inline helpers ───────────────────────────────────────────────────────────

class ProductImageInline(admin.StackedInline):
    model           = ProductImage
    extra           = 1
    readonly_fields = ("thumbnail_preview",)
    fields          = (
        ("image", "image_url"),          # upload OR url
        ("thumbnail_preview", "view_angle", "order"),
        "title", "alt_text", "meta_description", "caption",
    )

    def thumbnail_preview(self, obj):
        url = obj.effective_url if obj.pk else ""
        if url:
            return format_html(
                '<img src="{}" style="max-height:90px;max-width:160px;object-fit:cover;'
                'border-radius:6px;border:2px solid #dee2e6;margin:4px 0" />', url,
            )
        return format_html('<span style="color:#999">No image yet</span>')
    thumbnail_preview.short_description = "Preview"


class PostImageInline(admin.TabularInline):
    model           = PostImage
    extra           = 0
    readonly_fields = ("thumb", "synced_note")
    fields          = ("thumb", ("image","image_url"), ("order","alt_text"), "meta_description", "synced_note")

    def thumb(self, obj):
        url = obj.effective_url if obj.pk else ""
        if url:
            return format_html(
                '<img src="{}" style="max-height:60px;max-width:100px;object-fit:cover;'
                'border-radius:4px;border:1px solid #dee2e6" />', url,
            )
        return "—"
    thumb.short_description = "Preview"

    def synced_note(self, obj):
        if obj.pk and obj.image_url and not obj.image:
            return format_html('<span style="font-size:11px;color:#6c757d">⚡ Auto-synced</span>')
        return ""
    synced_note.short_description = ""


# ─── Utility: coloured status badge ──────────────────────────────────────────

STATUS_COLORS = {
    "draft":      "#6c757d",
    "processing": "#fd7e14",
    "ready":      "#0d6efd",
    "posted":     "#198754",
    "published":  "#198754",
    "synced":     "#198754",
    "failed":     "#dc3545",
    "pending":    "#ffc107",
    "active":     "#198754",
    "paused":     "#fd7e14",
}

def _status_badge(status_val):
    color = STATUS_COLORS.get(status_val, "#6c757d")
    return format_html(
        '<span style="background:{};color:#fff;padding:2px 10px;border-radius:12px;'
        'font-size:11px;font-weight:600">{}</span>',
        color, status_val.upper(),
    )

def _version_badge(version):
    colors = ["#6c757d","#0d6efd","#fd7e14","#dc3545","#6610f2"]
    color  = colors[min(version, len(colors)-1)]
    return format_html(
        '<span style="background:{};color:#fff;padding:2px 8px;border-radius:10px;'
        'font-size:11px;font-weight:700">-{:02d}</span>',
        color, version,
    )


# ─── FacebookPage ─────────────────────────────────────────────────────────────

@admin.register(FacebookPage)
class FacebookPageAdmin(admin.ModelAdmin):
    list_display  = ("name","page_id","active")
    list_editable = ("active",)


# ─── Product ──────────────────────────────────────────────────────────────────

@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display  = ("display_name_col","price","auction_grade","stock_status",
                     "post_tone","content_summary","created_at")
    list_filter   = ("brand","stock_status","post_tone","fuel_type","auction_grade")
    search_fields = ("name","brand","slug","stock_code","chassis_number")
    prepopulated_fields = {}  # slug auto-generated in save()
    readonly_fields = ("slug","review_text_preview","created_at","updated_at")
    inlines         = [ProductImageInline]

    fieldsets = (
        ("🚗 Basic Identity", {"fields": (
            "slug","name","brand","model_year","grade",
            ("color","interior_color"),("stock_code","reference","chassis_number"),
        )}),
        ("💰 Price",          {"fields": ("price",)}),
        ("⚙️ Engine",          {"fields": (
            "engine","horsepower",("fuel_type","transmission","drive_type"),("mileage","fuel_economy"),
        )}),
        ("🪑 Vehicle Info",   {"fields": (("body_type","seating"),"wheel_size",("airbags","safety_systems"),"infotainment")}),
        ("🏆 Import",          {"fields": (("auction_grade","stock_status"),)}),
        ("✨ Features",        {"fields": ("features","special_offers","target_audience")}),
        ("📣 Post Settings",   {"description":"⚠️ Set Tone & Language BEFORE generating content.",
                                "fields": (("post_tone","post_language"),)}),
        ("🤖 AI Review",       {"fields": ("review_text_preview","review_text")}),
        ("⚙️ Other",           {"classes":("collapse",),"fields":("category","location","image_url","created_at","updated_at")}),
    )

    actions = [
        "action_generate_all_drafts",
        "action_generate_post_draft",
        "action_generate_and_publish_post",
        "action_generate_story_draft",
        "action_generate_reel_draft",
        "action_generate_banner",
        "action_generate_review",
        "action_generate_alt_text",
        "action_queue_groups",
        "action_sync_catalog",
        "action_create_ad",
    ]

    def display_name_col(self, obj):
        return obj.display_name
    display_name_col.short_description = "Product"
    display_name_col.admin_order_field = "name"

    def content_summary(self, obj):
        posts   = obj.posts.count()
        stories = obj.stories.count()
        reels   = obj.reels.count()
        banners = obj.banner_videos.count()
        groups  = obj.group_queue.count()
        return format_html(
            '<span style="font-size:11px">📝{p} 📸{s} 🎬{r} 🖼{b} 👥{g}</span>',
            p=posts, s=stories, r=reels, b=banners, g=groups,
        )
    content_summary.short_description = "Content"

    def review_text_preview(self, obj):
        if obj.review_text:
            return format_html("<pre style='white-space:pre-wrap;font-size:12px'>{}</pre>", obj.review_text)
        return "— not generated yet —"
    review_text_preview.short_description = "Review Preview"

    # ── Admin Actions ─────────────────────────────────────────────────

    @admin.action(description="🚀 Generate ALL Drafts — Post + Story + Reel + Banner + Groups")
    def action_generate_all_drafts(self, request, queryset):
        for p in queryset:
            full_content_blast.delay(p.id, {
                "page_post":True,"story":True,"reel":True,
                "banner":True,"queue_groups":True,"sync_catalog":False,
            })
        self.message_user(request,
            f"✅ Full draft generation queued for {queryset.count()} product(s). "
            f"Review in Generated Posts / Stories / Reels / Banners / Group Queue.")

    @admin.action(description="✍️ Generate Post Draft (review before publishing)")
    def action_generate_post_draft(self, request, queryset):
        from .tasks import _next_version
        for p in queryset:
            post = GeneratedPost.objects.create(product=p, status="draft",
                                                version=GeneratedPost.objects.filter(product=p).count())
            generate_post_only.delay(post.id)
        self.message_user(request, f"✅ {queryset.count()} post draft(s) queued. Review in Generated Posts.")

    @admin.action(description="🤖 Generate Post + Publish Immediately")
    def action_generate_and_publish_post(self, request, queryset):
        for p in queryset:
            cnt  = GeneratedPost.objects.filter(product=p).count()
            post = GeneratedPost.objects.create(product=p, status="draft", version=cnt)
            generate_and_publish_post.delay(post.id)
        self.message_user(request, f"✅ {queryset.count()} post(s) generating + publishing.")

    @admin.action(description="📸 Generate Story Draft (review before publishing)")
    def action_generate_story_draft(self, request, queryset):
        for p in queryset:
            generate_story_draft.delay(p.id)
        self.message_user(request, f"✅ Story drafts queued. Review in Facebook Stories.")

    @admin.action(description="🎬 Generate Reel Draft (review before publishing)")
    def action_generate_reel_draft(self, request, queryset):
        for p in queryset:
            generate_reel_draft.delay(p.id)
        self.message_user(request, f"✅ Reel drafts queued. Review in Facebook Reels.")

    @admin.action(description="🖼️ Generate Banner Image/GIF (review before publishing)")
    def action_generate_banner(self, request, queryset):
        for p in queryset:
            generate_banner_video.delay(p.id)
        self.message_user(request, f"✅ Banner generation queued. Review in Banner Videos.")

    @admin.action(description="⭐ Generate AI Expert Review")
    def action_generate_review(self, request, queryset):
        for p in queryset:
            generate_review.delay(p.id)
        self.message_user(request, f"✅ Review generation queued for {queryset.count()} product(s).")

    @admin.action(description="🖼️ Generate AI Alt Text for All Images")
    def action_generate_alt_text(self, request, queryset):
        total = sum(generate_alt_text_for_product(p.id) or 0 for p in queryset)
        self.message_user(request, f"✅ Alt text generated for {total} image(s).")

    @admin.action(description="👥 Generate Group Post Copy")
    def action_queue_groups(self, request, queryset):
        for p in queryset:
            queue_groups_for_product.delay(p.id)
        self.message_user(request, f"✅ Group post copy queued. Check Group Post Queue.")

    @admin.action(description="🛒 Sync to Facebook Catalog (Marketplace)")
    def action_sync_catalog(self, request, queryset):
        catalog = FacebookCatalog.objects.filter(active=True).first()
        if not catalog:
            self.message_user(request, "❌ No active FacebookCatalog.", level="error"); return
        for p in queryset:
            create_catalog_listing_for_product.delay(p.id, catalog.id)
        self.message_user(request, f"✅ Catalog sync queued for {queryset.count()} product(s).")

    @admin.action(description="🎯 Create Facebook Ad (requires Ad Account)")
    def action_create_ad(self, request, queryset):
        acc = AdAccount.objects.filter(active=True).first()
        if not acc:
            self.message_user(request,"❌ No active AdAccount.", level="error"); return
        try:
            from .tasks import create_ad_for_product
            for p in queryset:
                create_ad_for_product.delay(p.id, acc.id)
            self.message_user(request, f"✅ Ad campaigns queued — starts PAUSED.")
        except ImportError:
            self.message_user(request,"⚠️ Ad tasks not available.", level="error")


# ─── GeneratedPost ────────────────────────────────────────────────────────────

@admin.register(GeneratedPost)
class GeneratedPostAdmin(admin.ModelAdmin):
    list_display      = ("slug_col","product","version_col","status_col","publish_btn",
                         "regen_btn","created_at")
    list_filter       = ("status","product__brand")
    search_fields     = ("slug","product__name","product__brand")
    list_select_related = ("product",)
    readonly_fields   = ("slug","facebook_post_id","version","created_at","updated_at",
                         "caption_preview","short_ad_preview")
    filter_horizontal = ("facebook_pages",)
    inlines           = [PostImageInline]
    actions           = ["action_publish","action_regenerate","action_regen_publish"]

    fieldsets = (
        ("🔗 Identity",       {"fields": ("slug","version","product","facebook_pages")}),
        ("👁 Preview",         {"fields": ("caption_preview","short_ad_preview")}),
        ("✏️ Content",         {"classes":("collapse",),
                                "fields":("caption","short_ad","hashtags","seo_keywords",
                                          "cta","emojis","emotion_trigger_words","audience_focus")}),
        ("📊 Status",          {"fields": ("status","scheduled_time","facebook_post_id")}),
        ("🕐 Timestamps",      {"classes":("collapse",),"fields":("created_at","updated_at")}),
    )

    def slug_col(self, obj):
        return format_html('<code style="font-size:12px">{}</code>', obj.slug or "—")
    slug_col.short_description = "Slug"
    slug_col.admin_order_field = "slug"

    def version_col(self, obj):
        return _version_badge(obj.version)
    version_col.short_description = "Ver"
    version_col.admin_order_field = "version"

    def status_col(self, obj):
        return _status_badge(obj.status)
    status_col.short_description = "Status"
    status_col.admin_order_field = "status"

    def publish_btn(self, obj):
        url = reverse("marketing_publish_post", args=[obj.id])
        c   = "#198754" if obj.status == "ready" else "#adb5bd"
        return format_html(
            '<a href="{}" style="background:{};color:#fff;padding:3px 10px;'
            'border-radius:4px;font-size:11px;text-decoration:none;white-space:nowrap">▶ Publish</a>', url, c)
    publish_btn.short_description = "Publish"

    def regen_btn(self, obj):
        url = reverse("marketing_regenerate_post", args=[obj.id])
        return format_html(
            '<a href="{}" style="background:#fd7e14;color:#fff;padding:3px 10px;'
            'border-radius:4px;font-size:11px;text-decoration:none;white-space:nowrap">🔄 Regen</a>', url)
    regen_btn.short_description = "Regen"

    def caption_preview(self, obj):
        if obj.caption:
            return format_html(
                "<pre style='white-space:pre-wrap;font-size:12px;background:#f8f9fa;"
                "padding:12px;border-radius:6px;max-height:400px;overflow-y:auto'>{}</pre>",
                obj.caption[:1200])
        return "— not generated yet —"
    caption_preview.short_description = "Full Post Preview"

    def short_ad_preview(self, obj):
        if obj.short_ad:
            return format_html("<pre style='white-space:pre-wrap;font-size:12px;background:#f8f9fa;"
                               "padding:10px;border-radius:6px'>{}</pre>", obj.short_ad)
        return "—"
    short_ad_preview.short_description = "Short Ad Preview"

    @admin.action(description="▶ Publish selected posts to Facebook")
    def action_publish(self, request, queryset):
        n = 0
        for p in queryset.exclude(status="posted"):
            publish_post_to_facebook.delay(p.id); n += 1
        self.message_user(request, f"✅ {n} post(s) queued for publishing.")

    @admin.action(description="🔄 Regenerate — new version draft (review before publishing)")
    def action_regenerate(self, request, queryset):
        pids = list(queryset.values_list("product_id",flat=True).distinct())
        for pid in pids: regenerate_post_new_version.delay(pid, publish=False)
        self.message_user(request, f"✅ {len(pids)} new version draft(s) queued.")

    @admin.action(description="🔄🚀 Regenerate + Publish Immediately")
    def action_regen_publish(self, request, queryset):
        pids = list(queryset.values_list("product_id",flat=True).distinct())
        for pid in pids: regenerate_post_new_version.delay(pid, publish=True)
        self.message_user(request, f"✅ {len(pids)} new version(s) generating + publishing.")


# ─── FacebookStory ────────────────────────────────────────────────────────────

@admin.register(FacebookStory)
class FacebookStoryAdmin(admin.ModelAdmin):
    list_display        = ("slug_col","product","version_col","status_col",
                           "publish_btn","regen_btn","created_at")
    list_filter         = ("status","product__brand")
    search_fields       = ("slug","product__name")
    list_select_related = ("product","facebook_page")
    readonly_fields     = ("slug","version","fb_story_id","error_message","published_at","caption_preview")
    actions             = ["action_publish","action_regenerate","action_regen_publish"]

    fieldsets = (
        ("🔗 Identity",  {"fields": ("slug","version","product","facebook_page","story_type")}),
        ("📸 Content",   {"fields": ("caption_preview","caption","media_url","link_url")}),
        ("📊 Status",    {"fields": ("status","scheduled_for","fb_story_id","error_message","published_at")}),
    )

    def slug_col(self, obj):
        return format_html('<code style="font-size:12px">{}</code>', obj.slug or "—")
    slug_col.short_description = "Slug"

    def version_col(self, obj):
        return _version_badge(obj.version)
    version_col.short_description = "Ver"

    def status_col(self, obj):
        return _status_badge(obj.status)
    status_col.short_description = "Status"

    def publish_btn(self, obj):
        url = reverse("marketing_publish_story", args=[obj.id])
        c   = "#198754" if obj.status == "draft" else "#adb5bd"
        return format_html(
            '<a href="{}" style="background:{};color:#fff;padding:3px 10px;'
            'border-radius:4px;font-size:11px;text-decoration:none">▶ Publish</a>', url, c)
    publish_btn.short_description = "Publish"

    def regen_btn(self, obj):
        url = reverse("marketing_regen_story", args=[obj.id])
        return format_html(
            '<a href="{}" style="background:#fd7e14;color:#fff;padding:3px 10px;'
            'border-radius:4px;font-size:11px;text-decoration:none">🔄 Regen</a>', url)
    regen_btn.short_description = "Regen"

    def caption_preview(self, obj):
        return format_html("<pre style='font-size:12px;background:#f8f9fa;padding:10px;border-radius:6px'>{}</pre>", obj.caption) if obj.caption else "—"
    caption_preview.short_description = "Caption Preview"

    @admin.action(description="▶ Publish selected stories")
    def action_publish(self, request, queryset):
        n=0
        for s in queryset.exclude(status="published"):
            publish_facebook_story.delay(s.id); n+=1
        self.message_user(request, f"✅ {n} story/stories queued.")

    @admin.action(description="🔄 Regenerate — new version draft")
    def action_regenerate(self, request, queryset):
        pids = list(queryset.values_list("product_id",flat=True).distinct())
        for pid in pids: regenerate_story_new_version.delay(pid, publish=False)
        self.message_user(request, f"✅ {len(pids)} new story draft(s) queued.")

    @admin.action(description="🔄🚀 Regenerate + Publish Immediately")
    def action_regen_publish(self, request, queryset):
        pids = list(queryset.values_list("product_id",flat=True).distinct())
        for pid in pids: regenerate_story_new_version.delay(pid, publish=True)
        self.message_user(request, f"✅ {len(pids)} story/stories generating + publishing.")


# ─── FacebookReel ─────────────────────────────────────────────────────────────

@admin.register(FacebookReel)
class FacebookReelAdmin(admin.ModelAdmin):
    list_display        = ("slug_col","product","version_col","status_col",
                           "publish_btn","regen_btn","created_at")
    list_filter         = ("status","product__brand")
    search_fields       = ("slug","product__name")
    list_select_related = ("product","facebook_page")
    readonly_fields     = ("slug","version","fb_video_id","fb_reel_id","error_message","published_at","desc_preview")
    actions             = ["action_publish","action_regenerate","action_regen_publish"]

    fieldsets = (
        ("🔗 Identity",  {"fields": ("slug","version","product","facebook_page")}),
        ("🎬 Content",   {"fields": ("desc_preview","description","video_url","thumbnail_url")}),
        ("📊 Status",    {"fields": ("status","scheduled_for","fb_video_id","fb_reel_id","error_message","published_at")}),
    )

    def slug_col(self, obj):
        return format_html('<code style="font-size:12px">{}</code>', obj.slug or "—")
    slug_col.short_description = "Slug"

    def version_col(self, obj):
        return _version_badge(obj.version)
    version_col.short_description = "Ver"

    def status_col(self, obj):
        return _status_badge(obj.status)
    status_col.short_description = "Status"

    def publish_btn(self, obj):
        url = reverse("marketing_publish_reel", args=[obj.id])
        c   = "#198754" if obj.status == "draft" else "#adb5bd"
        return format_html(
            '<a href="{}" style="background:{};color:#fff;padding:3px 10px;'
            'border-radius:4px;font-size:11px;text-decoration:none">▶ Publish</a>', url, c)
    publish_btn.short_description = "Publish"

    def regen_btn(self, obj):
        url = reverse("marketing_regen_reel", args=[obj.id])
        return format_html(
            '<a href="{}" style="background:#fd7e14;color:#fff;padding:3px 10px;'
            'border-radius:4px;font-size:11px;text-decoration:none">🔄 Regen</a>', url)
    regen_btn.short_description = "Regen"

    def desc_preview(self, obj):
        return format_html("<pre style='font-size:12px;background:#f8f9fa;padding:10px;border-radius:6px'>{}</pre>", obj.description) if obj.description else "—"
    desc_preview.short_description = "Description Preview"

    @admin.action(description="▶ Publish selected reels")
    def action_publish(self, request, queryset):
        n=0
        for r in queryset.exclude(status="published"):
            publish_facebook_reel.delay(r.id); n+=1
        self.message_user(request, f"✅ {n} reel(s) queued.")

    @admin.action(description="🔄 Regenerate — new version draft")
    def action_regenerate(self, request, queryset):
        pids = list(queryset.values_list("product_id",flat=True).distinct())
        for pid in pids: regenerate_reel_new_version.delay(pid, publish=False)
        self.message_user(request, f"✅ {len(pids)} new reel draft(s) queued.")

    @admin.action(description="🔄🚀 Regenerate + Publish Immediately")
    def action_regen_publish(self, request, queryset):
        pids = list(queryset.values_list("product_id",flat=True).distinct())
        for pid in pids: regenerate_reel_new_version.delay(pid, publish=True)
        self.message_user(request, f"✅ {len(pids)} reel(s) generating + publishing.")


# ─── BannerVideo ──────────────────────────────────────────────────────────────

@admin.register(BannerVideo)
class BannerVideoAdmin(admin.ModelAdmin):
    list_display        = ("slug_col","product","version_col","status_col","preview_col","publish_btn","created_at")
    list_filter         = ("status","product__brand")
    search_fields       = ("slug","product__name")
    list_select_related = ("product","facebook_page")
    readonly_fields     = ("slug","version","fb_post_id","error_message","created_at","banner_preview")
    actions             = ["action_publish","action_regenerate"]

    fieldsets = (
        ("🔗 Identity",  {"fields": ("slug","version","product","facebook_page")}),
        ("🖼️ Content",   {"fields": ("banner_preview","banner_image","video_url","caption")}),
        ("📊 Status",    {"fields": ("status","fb_post_id","error_message","created_at")}),
    )

    def slug_col(self, obj):
        return format_html('<code style="font-size:12px">{}</code>', obj.slug or "—")
    slug_col.short_description = "Slug"

    def version_col(self, obj):
        return _version_badge(obj.version)
    version_col.short_description = "Ver"

    def status_col(self, obj):
        return _status_badge(obj.status)
    status_col.short_description = "Status"

    def preview_col(self, obj):
        url = obj.video_url
        if not url and obj.banner_image:
            try: url = obj.banner_image.url
            except Exception: pass
        if url:
            return format_html('<img src="{}" style="max-height:50px;max-width:80px;object-fit:cover;border-radius:4px" />', url)
        return "—"
    preview_col.short_description = "Preview"

    def publish_btn(self, obj):
        url = reverse("marketing_publish_banner", args=[obj.id])
        c   = "#198754" if obj.status == "draft" else "#adb5bd"
        return format_html(
            '<a href="{}" style="background:{};color:#fff;padding:3px 10px;'
            'border-radius:4px;font-size:11px;text-decoration:none">▶ Publish</a>', url, c)
    publish_btn.short_description = "Publish"

    def banner_preview(self, obj):
        url = obj.video_url or (obj.banner_image.url if obj.banner_image else "")
        if url:
            return format_html('<img src="{}" style="max-width:100%;max-height:300px;border-radius:8px" />', url)
        return "— not generated yet —"
    banner_preview.short_description = "Banner Preview"

    @admin.action(description="▶ Publish selected banners to Facebook")
    def action_publish(self, request, queryset):
        n=0
        for b in queryset.exclude(status="published"):
            publish_banner_video.delay(b.id); n+=1
        self.message_user(request, f"✅ {n} banner(s) queued.")

    @admin.action(description="🔄 Regenerate selected banners")
    def action_regenerate(self, request, queryset):
        pids = list(queryset.values_list("product_id",flat=True).distinct())
        for pid in pids: generate_banner_video.delay(pid)
        self.message_user(request, f"✅ {len(pids)} banner(s) regenerating.")


# ─── AdAccount & AdCampaign ───────────────────────────────────────────────────

@admin.register(AdAccount)
class AdAccountAdmin(admin.ModelAdmin):
    list_display  = ("name","ad_account_id","active")
    list_editable = ("active",)


@admin.register(AdCampaign)
class AdCampaignAdmin(admin.ModelAdmin):
    list_display        = ("slug_col","product","version_col","objective","status_col","daily_budget","launch_btn","created_at")
    list_filter         = ("status","objective","product__brand")
    search_fields       = ("slug","product__name","fb_campaign_id")
    list_select_related = ("product","ad_account")
    readonly_fields     = ("slug","version","fb_campaign_id","fb_adset_id","fb_ad_id","fb_creative_id",
                           "error_message","created_at","updated_at","ad_copy_preview")
    actions             = ["action_launch","action_gen_copy"]

    fieldsets = (
        ("🔗 Identity",      {"fields": ("slug","version","product","ad_account","generated_post")}),
        ("⚙️ Campaign",       {"fields": ("name","objective",("daily_budget","cta_button"),("start_time","end_time"))}),
        ("✍️ Ad Copy",        {"fields": ("ad_headline","ad_body","ad_description","ad_copy_preview")}),
        ("🎯 Targeting",      {"fields": ("target_location",("target_age_min","target_age_max"),"target_interests")}),
        ("📊 Results",        {"fields": ("status","fb_campaign_id","fb_adset_id","fb_ad_id","fb_creative_id","error_message")}),
        ("🕐 Timestamps",     {"classes":("collapse",),"fields":("created_at","updated_at")}),
    )

    def slug_col(self, obj):
        return format_html('<code style="font-size:12px">{}</code>', obj.slug or "—")
    slug_col.short_description = "Slug"

    def version_col(self, obj):
        return _version_badge(obj.version)
    version_col.short_description = "Ver"

    def status_col(self, obj):
        return _status_badge(obj.status)
    status_col.short_description = "Status"

    def launch_btn(self, obj):
        url = reverse("marketing_launch_ad", args=[obj.id])
        c   = "#dc3545" if obj.status == "draft" else "#adb5bd"
        return format_html(
            '<a href="{}" style="background:{};color:#fff;padding:3px 10px;'
            'border-radius:4px;font-size:11px;text-decoration:none">🎯 Launch</a>', url, c)
    launch_btn.short_description = "Launch"

    def ad_copy_preview(self, obj):
        if obj.ad_headline:
            return format_html(
                "<div style='background:#f8f9fa;padding:10px;border-radius:6px;font-size:12px'>"
                "<b>Headline:</b> {}<br><b>Body:</b> {}<br><b>Description:</b> {}<br><b>CTA:</b> {}</div>",
                obj.ad_headline, obj.ad_body, obj.ad_description, obj.cta_button)
        return "— not generated yet —"
    ad_copy_preview.short_description = "Ad Copy Preview"

    @admin.action(description="🎯 Launch selected ad campaigns")
    def action_launch(self, request, queryset):
        try:
            from .tasks import create_facebook_ad
            n=0
            for c in queryset.filter(status="draft"):
                create_facebook_ad.delay(c.id); n+=1
            self.message_user(request, f"✅ {n} campaign(s) queued — starts PAUSED.")
        except ImportError:
            self.message_user(request,"⚠️ Ad tasks not available.", level="error")

    @admin.action(description="✍️ Generate AI ad copy only")
    def action_gen_copy(self, request, queryset):
        from .services.ads_service import AdsService
        for campaign in queryset:
            if not campaign.ad_headline:
                copy = AdsService.generate_ad_copy(campaign.product, campaign.objective)
                campaign.ad_headline    = copy.get("headline","")
                campaign.ad_body        = copy.get("body","")
                campaign.ad_description = copy.get("description","")
                campaign.cta_button     = copy.get("cta_button","CONTACT_US")
                campaign.save()
        self.message_user(request, "✅ Ad copy generated.")


# ─── Catalog ──────────────────────────────────────────────────────────────────

@admin.register(FacebookCatalog)
class FacebookCatalogAdmin(admin.ModelAdmin):
    list_display  = ("name","catalog_id","active")
    list_editable = ("active",)
    actions       = ["action_sync_all"]

    @admin.action(description="🔄 Sync ALL pending listings")
    def action_sync_all(self, request, queryset):
        sync_all_catalog_listings.delay()
        self.message_user(request, "✅ Full catalog sync queued.")


@admin.register(CatalogListing)
class CatalogListingAdmin(admin.ModelAdmin):
    list_display        = ("slug_col","product","version_col","catalog","status_col","fb_item_id","synced_at","sync_btn")
    list_filter         = ("status","catalog","product__brand")
    search_fields       = ("slug","product__name","fb_item_id")
    list_select_related = ("product","catalog")
    readonly_fields     = ("slug","version","fb_item_id","status","synced_at")
    actions             = ["action_sync"]

    def slug_col(self, obj):
        return format_html('<code style="font-size:12px">{}</code>', obj.slug or "—")
    slug_col.short_description = "Slug"

    def version_col(self, obj):
        return _version_badge(obj.version)
    version_col.short_description = "Ver"

    def status_col(self, obj):
        return _status_badge(obj.status)
    status_col.short_description = "Status"

    def sync_btn(self, obj):
        url = reverse("marketing_sync_listing", args=[obj.id])
        return format_html(
            '<a href="{}" style="background:#17a2b8;color:#fff;padding:3px 10px;'
            'border-radius:4px;font-size:11px;text-decoration:none">🔄 Sync</a>', url)
    sync_btn.short_description = "Sync"

    @admin.action(description="🔄 Sync selected to Facebook Catalog")
    def action_sync(self, request, queryset):
        n=0
        for l in queryset: sync_catalog_listing.delay(l.id); n+=1
        self.message_user(request, f"✅ {n} listing(s) queued.")


# ─── Facebook Groups ──────────────────────────────────────────────────────────

@admin.register(FacebookGroup)
class FacebookGroupAdmin(admin.ModelAdmin):
    list_display  = ("name","group_url","active","notes")
    list_editable = ("active",)


@admin.register(GroupPostQueue)
class GroupPostQueueAdmin(admin.ModelAdmin):
    list_display        = ("slug_col","product","group","version_col","status_col",
                           "scheduled_for","copy_btn","mark_btn")
    list_filter         = ("status","group","product__brand")
    search_fields       = ("slug","product__name","group__name")
    list_select_related = ("product","group")
    readonly_fields     = ("slug","version","post_text_preview","posted_at","created_at")
    actions             = ["action_regenerate","action_mark_posted"]

    fieldsets = (
        ("🔗 Identity",   {"fields": ("slug","version","product","group","generated_post")}),
        ("📝 Post Text",   {"fields": ("post_text_preview","post_text")}),
        ("📅 Scheduling",  {"fields": ("status","scheduled_for","posted_at","notes")}),
        ("🕐 Timestamps",  {"classes":("collapse",),"fields":("created_at",)}),
    )

    def slug_col(self, obj):
        return format_html('<code style="font-size:12px">{}</code>', obj.slug or "—")
    slug_col.short_description = "Slug"

    def version_col(self, obj):
        return _version_badge(obj.version)
    version_col.short_description = "Ver"

    def status_col(self, obj):
        return _status_badge(obj.status)
    status_col.short_description = "Status"

    def post_text_preview(self, obj):
        if obj.post_text:
            return format_html(
                "<pre style='white-space:pre-wrap;font-size:12px;background:#f8f9fa;"
                "padding:12px;border-radius:6px;max-height:300px;overflow-y:auto'>{}</pre>",
                obj.post_text)
        return "—"
    post_text_preview.short_description = "⚠️ Copy this and paste into the Facebook Group manually"

    def copy_btn(self, obj):
        url = reverse("marketing_group_queue_detail", args=[obj.id])
        return format_html(
            '<a href="{}" style="background:#6f42c1;color:#fff;padding:3px 10px;'
            'border-radius:4px;font-size:11px;text-decoration:none">📋 View & Copy</a>', url)
    copy_btn.short_description = "Copy"

    def mark_btn(self, obj):
        if obj.status == "pending":
            url = reverse("marketing_mark_group_posted", args=[obj.id])
            return format_html(
                '<a href="{}" style="background:#198754;color:#fff;padding:3px 10px;'
                'border-radius:4px;font-size:11px;text-decoration:none">✅ Mark Posted</a>', url)
        return format_html('<span style="color:#6c757d;font-size:11px">{}</span>', obj.status)
    mark_btn.short_description = "Status"

    @admin.action(description="🔄 Regenerate group post copy")
    def action_regenerate(self, request, queryset):
        for item in queryset:
            text = GroupsService.generate_group_post(item.product, item.group)
            item.post_text = text; item.save(update_fields=["post_text"])
        self.message_user(request, f"✅ Regenerated {queryset.count()} group post(s).")

    @admin.action(description="✅ Mark selected as Posted")
    def action_mark_posted(self, request, queryset):
        queryset.update(status="posted", posted_at=timezone.now())
        self.message_user(request, f"✅ {queryset.count()} item(s) marked.")
