# marketing/models.py
"""
Car Earth – Marketing Models
─────────────────────────────────────────────────────────────────────────────
Slug convention  :  {product-slug}-{type}-{version:02d}
                    e.g. toyota-harrier-2021-post-00
                         toyota-harrier-2021-story-01
                         toyota-harrier-2021-reel-02

Every generated-content model (GeneratedPost, FacebookStory, FacebookReel,
BannerVideo, AdCampaign, CatalogListing, GroupPostQueue) carries:
  • slug       – unique URL-safe identifier built from product + type + version
  • version    – integer counter (0 = first, 1 = first regen, …)
  • status     – draft | processing | ready | posted | failed

Product images support BOTH:
  • image      – CloudinaryField (file upload through admin / API)
  • image_url  – URLField       (paste any public URL)
  effective_url property resolves whichever is set (Cloudinary wins).
"""

import re
from django.db import models
from django.utils.text import slugify
from cloudinary.models import CloudinaryField
from django.core.exceptions import ValidationError
from urllib.parse import urlparse


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _make_slug(base: str, model_class, suffix: str) -> str:
    """
    Build a unique slug: {base}-{suffix}-{nn}
    Increments nn until no row with that slug exists.
    """
    base_clean = re.sub(r"[^a-z0-9]+", "-", base.lower()).strip("-")[:50]
    for i in range(100):
        candidate = f"{base_clean}-{suffix}-{i:02d}"
        if not model_class.objects.filter(slug=candidate).exists():
            return candidate
    # Fallback – should never happen
    import uuid
    return f"{base_clean}-{suffix}-{uuid.uuid4().hex[:6]}"


# ─────────────────────────────────────────────────────────────────────────────
# Facebook Page
# ─────────────────────────────────────────────────────────────────────────────

class FacebookPage(models.Model):
    name = models.CharField(max_length=255)

    page_id = models.CharField(max_length=50, unique=True)
    page_name = models.CharField(max_length=255, blank=True)

    # 🔐 TOKEN SYSTEM
    user_access_token = models.TextField(help_text="Short or long lived user token")
    page_access_token = models.TextField(blank=True)

    token_expires_at = models.DateTimeField(null=True, blank=True)

    # IG LINK
    instagram_business_id = models.CharField(max_length=50, blank=True)

    active = models.BooleanField(default=True)

    last_error = models.TextField(blank=True)

    def __str__(self):
        return f"{self.name} ({self.page_id})"


# ─────────────────────────────────────────────────────────────────────────────
# Product
# ─────────────────────────────────────────────────────────────────────────────

class Product(models.Model):
    FUEL_CHOICES          = [("petrol","Petrol"),("hybrid","Hybrid"),("diesel","Diesel"),("electric","Electric")]
    DRIVE_CHOICES         = [("2wd","2WD"),("4wd","4WD"),("awd","AWD")]
    TRANSMISSION_CHOICES  = [("automatic","Automatic"),("cvt","CVT Automatic"),("ecvt","E-CVT"),("fat","FAT Automatic"),("manual","Manual")]
    AUCTION_GRADE_CHOICES = [("6","6 – Near Brand New"),("5","5 – Excellent"),("4.5","4.5 – Very Good"),("4","4 – Good"),("3.5","3.5"),("3","3 – Average"),("R","R – Repaired/Repainted"),("non","Non-Auction")]
    STATUS_CHOICES        = [("ready","Ready / At Showroom"),("on_way","On the Way"),("waiting","Waiting for Shipment"),("prebooking","Pre-booking Open")]
    TONE_CHOICES          = [("standard","Standard"),("vip","VIP / Luxury"),("seo","SEO / Search-Style"),("urgent","Urgent / Deal")]
    LANGUAGE_CHOICES      = [("mixed","Bangla + English"),("english","English Only"),("bangla","বাংলা Only")]

    # ── Identity ──────────────────────────────────────────────────────
    name           = models.CharField(max_length=255)
    slug           = models.SlugField(max_length=120, unique=True, blank=True,
                                      help_text="Auto-generated. Leave blank.")
    brand          = models.CharField(max_length=100, blank=True)
    model_year     = models.CharField(max_length=10, blank=True)
    grade          = models.CharField(max_length=100, blank=True)
    color          = models.CharField(max_length=100, blank=True)
    interior_color = models.CharField(max_length=100, blank=True)
    stock_code     = models.CharField(max_length=100, blank=True)
    chassis_number = models.CharField(max_length=100, blank=True)
    reference      = models.CharField(max_length=50, blank=True)

    # ── Price ─────────────────────────────────────────────────────────
    price          = models.CharField(max_length=50, default="0",
                                      help_text="e.g. 52.50 Lac or 4350000")

    # ── Engine ────────────────────────────────────────────────────────
    engine         = models.CharField(max_length=100, blank=True)
    horsepower     = models.CharField(max_length=50, blank=True)
    fuel_type      = models.CharField(max_length=20, choices=FUEL_CHOICES, blank=True)
    transmission   = models.CharField(max_length=20, choices=TRANSMISSION_CHOICES, blank=True)
    drive_type     = models.CharField(max_length=10, choices=DRIVE_CHOICES, blank=True)
    mileage        = models.CharField(max_length=50, blank=True)
    fuel_economy   = models.CharField(max_length=50, blank=True)

    # ── Vehicle ───────────────────────────────────────────────────────
    body_type      = models.CharField(max_length=50, blank=True)
    seating        = models.CharField(max_length=20, blank=True)
    wheel_size     = models.CharField(max_length=50, blank=True)
    airbags        = models.CharField(max_length=50, blank=True)
    infotainment   = models.CharField(max_length=255, blank=True)
    safety_systems = models.CharField(max_length=255, blank=True)

    # ── Import ────────────────────────────────────────────────────────
    auction_grade  = models.CharField(max_length=10, choices=AUCTION_GRADE_CHOICES, blank=True)
    stock_status   = models.CharField(max_length=20, choices=STATUS_CHOICES, default="ready")

    # ── Marketing ─────────────────────────────────────────────────────
    features        = models.TextField(blank=True)
    special_offers  = models.TextField(blank=True)
    target_audience = models.CharField(max_length=255, blank=True)
    post_tone       = models.CharField(max_length=20, choices=TONE_CHOICES, default="standard")
    post_language   = models.CharField(max_length=10, choices=LANGUAGE_CHOICES, default="mixed")
    category        = models.CharField(max_length=100, blank=True)
    location        = models.CharField(max_length=100, blank=True, default="Baridhara, Dhaka")

    # ── AI Content ────────────────────────────────────────────────────
    review_text    = models.TextField(blank=True,
                                      help_text="AI-generated expert review / opinion")
    ai_content_json = models.JSONField(default=dict, blank=True)
    ai_media_json   = models.JSONField(default=dict, blank=True)

    # ── Legacy single image URL (kept for compat) ─────────────────────
    image_url      = models.URLField(blank=True, null=True)

    created_at     = models.DateTimeField(auto_now_add=True)
    updated_at     = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        if not self.slug:
            base = f"{self.model_year}-{self.brand}-{self.name}"
            self.slug = slugify(base)[:100] or slugify(self.name)[:100]
            # Ensure uniqueness
            orig = self.slug
            n = 1
            while Product.objects.filter(slug=self.slug).exclude(pk=self.pk).exists():
                self.slug = f"{orig}-{n}"
                n += 1
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.model_year} {self.brand} {self.name}"

    @property
    def display_name(self):
        return f"{self.model_year} {self.brand} {self.name} {self.grade}".strip()

    class Meta:
        ordering = ["-created_at"]


# ─────────────────────────────────────────────────────────────────────────────
# Product Image  (supports both file upload AND URL)
# ─────────────────────────────────────────────────────────────────────────────

class ProductImage(models.Model):
    """
    Two ways to supply an image — use one or both:
      image     → CloudinaryField file upload (stored on Cloudinary, URL auto-generated)
      image_url → paste any public URL (CDN, auction house, WhatsApp, etc.)

    effective_url property resolves whichever is set (Cloudinary wins).
    Signals auto-sync effective_url → PostImage for all pending GeneratedPosts.
    """
    VIEW_CHOICES = [
        ("front",    "Front View"),
        ("rear",     "Rear View"),
        ("side",     "Side View"),
        ("interior", "Interior"),
        ("engine",   "Engine Compartment"),
        ("360cam",   "360° Camera Display"),
        ("other",    "Other"),
    ]

    product    = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="images")

    # ── Image sources (use one or both) ──────────────────────────────
    image      = CloudinaryField(
        "image", folder="car_earth/products", blank=True, null=True,
        help_text="Upload file → stored on Cloudinary automatically.",
    )
    image_url  = models.URLField(
        blank=True,
        help_text="OR paste a public image URL (CDN, auction site, etc.)",
    )

    # ── Shot metadata ─────────────────────────────────────────────────
    view_angle       = models.CharField(max_length=20, choices=VIEW_CHOICES, blank=True)
    order            = models.PositiveSmallIntegerField(default=0)

    # ── SEO / Alt text (AI-generated or manual) ───────────────────────
    title            = models.CharField(max_length=255, blank=True,
                                        help_text="e.g. 2021 Toyota Harrier – Front View")
    alt_text         = models.CharField(max_length=255, blank=True,
                                        help_text="Passed to Facebook as photo name. "
                                                  "Click 'Generate Alt Text' to auto-fill.")
    meta_description = models.TextField(blank=True,
                                        help_text="Longer description for OG / catalog")
    caption          = models.CharField(max_length=255, blank=True)

    @property
    def effective_url(self) -> str:
        """Cloudinary upload URL → manual image_url → ''"""
        if self.image:
            try:
                return self.image.url
            except Exception:
                pass
        return self.image_url or ""

    def __str__(self):
        return self.title or f"{self.product.name} – {self.get_view_angle_display() or 'Image'} #{self.order}"

    def auto_title(self) -> str:
        p    = self.product
        view = dict(self.VIEW_CHOICES).get(self.view_angle, "")
        return " ".join(filter(None, [p.model_year, p.brand, p.name, p.grade, "–", view]))

    class Meta:
        ordering = ["order"]


# ─────────────────────────────────────────────────────────────────────────────
# Generated Post
# ─────────────────────────────────────────────────────────────────────────────

class GeneratedPost(models.Model):
    STATUS_CHOICES = [
        ("draft","Draft"), ("processing","Processing"), ("ready","Ready"),
        ("scheduled","Scheduled"), ("posted","Posted"), ("failed","Failed"),
    ]

    product               = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="posts")
    facebook_pages        = models.ManyToManyField(FacebookPage, blank=True)
    slug                  = models.SlugField(max_length=150, unique=True, blank=True,
                                             help_text="Auto-generated slug. e.g. harrier-2021-post-00")
    version               = models.PositiveSmallIntegerField(default=0)

    caption               = models.TextField(blank=True, null=True)
    short_ad              = models.TextField(blank=True, null=True)
    hashtags              = models.TextField(blank=True, null=True)
    seo_keywords          = models.TextField(blank=True, null=True)
    cta                   = models.CharField(max_length=255, blank=True, null=True)
    emojis                = models.CharField(max_length=255, blank=True, null=True)
    emotion_trigger_words = models.TextField(blank=True, null=True)
    audience_focus        = models.TextField(blank=True, null=True)
    ai_content_json       = models.JSONField(default=dict, blank=True)
    ai_media_json         = models.JSONField(default=dict, blank=True)

    status           = models.CharField(max_length=20, choices=STATUS_CHOICES, default="draft")
    scheduled_time   = models.DateTimeField(blank=True, null=True)
    facebook_post_id = models.CharField(max_length=255, blank=True, null=True)
    created_at       = models.DateTimeField(auto_now_add=True)
    updated_at       = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        if not self.slug and self.product_id:
            self.slug = _make_slug(
                f"{self.product.slug if self.product.slug else self.product.name}",
                GeneratedPost, "post"
            )
        super().save(*args, **kwargs)

    @property
    def version_label(self) -> str:
        return f"-{self.version}"

    @property
    def display_name(self) -> str:
        return f"{self.product.display_name} — Post {self.version_label} ({self.status})"

    def __str__(self):
        return self.slug or self.display_name

    class Meta:
        ordering = ["-version", "-created_at"]


class PostImage(models.Model):
    """Image attached to a GeneratedPost. Auto-synced from ProductImage via signals."""
    post      = models.ForeignKey(GeneratedPost, on_delete=models.CASCADE, related_name="images")
    image     = CloudinaryField("image", folder="car_earth/posts", blank=True, null=True)
    image_url = models.URLField(blank=True,
                                help_text="Auto-synced from ProductImage.effective_url")
    alt_text         = models.CharField(max_length=255, blank=True)
    meta_description = models.TextField(blank=True)
    order            = models.PositiveSmallIntegerField(default=0)

    @property
    def effective_url(self) -> str:
        if self.image:
            try:
                return self.image.url
            except Exception:
                pass
        return self.image_url or ""

    def __str__(self):
        return self.alt_text or f"PostImage #{self.order} for {self.post_id}"

    class Meta:
        ordering = ["order"]


# ─────────────────────────────────────────────────────────────────────────────
# Facebook Story
# ─────────────────────────────────────────────────────────────────────────────

class FacebookStory(models.Model):
    TYPE_CHOICES   = [("photo","Photo Story"), ("video","Video Story")]
    STATUS_CHOICES = [("draft","Draft"),("processing","Processing"),
                      ("published","Published"),("failed","Failed")]

    product       = models.ForeignKey(Product, on_delete=models.CASCADE,
                                      related_name="stories", null=True, blank=True)
    facebook_page = models.ForeignKey(FacebookPage, on_delete=models.CASCADE)
    slug          = models.SlugField(max_length=150, unique=True, blank=True)
    version       = models.PositiveSmallIntegerField(default=0)

    story_type    = models.CharField(max_length=10, choices=TYPE_CHOICES, default="photo")
    media_url     = models.URLField(blank=True, help_text="Public URL of the image or video")
    caption       = models.TextField(blank=True)
    link_url      = models.URLField(blank=True)
    post_suggestion = models.TextField(
        blank=True,
        help_text="Suggestion pulled from the latest generated post (caption/short ad).",
    )
    ai_content_json = models.JSONField(default=dict, blank=True)
    ai_media_json = models.JSONField(default=dict, blank=True)

    status        = models.CharField(max_length=20, choices=STATUS_CHOICES, default="draft")
    fb_story_id   = models.CharField(max_length=255, blank=True)
    error_message = models.TextField(blank=True)
    scheduled_for = models.DateTimeField(null=True, blank=True)
    published_at  = models.DateTimeField(null=True, blank=True)
    created_at    = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.slug and self.product_id:
            self.slug = _make_slug(
                self.product.slug or self.product.name,
                FacebookStory, "story"
            )
        super().save(*args, **kwargs)

    @property
    def version_label(self):
        return f"-{self.version}"

    def __str__(self):
        return self.slug or f"Story – {self.product} ({self.status})"

    class Meta:
        ordering = ["-created_at"]
        verbose_name_plural = "Facebook Stories"


# ─────────────────────────────────────────────────────────────────────────────
# Facebook Reel
# ─────────────────────────────────────────────────────────────────────────────

class FacebookReel(models.Model):
    STATUS_CHOICES = [("draft","Draft"),("uploading","Uploading"),("processing","Processing"),
                      ("published","Published"),("failed","Failed")]

    product       = models.ForeignKey(Product, on_delete=models.CASCADE,
                                      related_name="reels", null=True, blank=True)
    facebook_page = models.ForeignKey(FacebookPage, on_delete=models.CASCADE)
    slug          = models.SlugField(max_length=150, unique=True, blank=True)
    version       = models.PositiveSmallIntegerField(default=0)

    video_url = models.URLField(
        blank=True,
        help_text="Public direct video file URL only (.mp4 recommended; .gif allowed). Do not use YouTube/social page links."
    )
    ai_content_json = models.JSONField(default=dict, blank=True)
    ai_media_json = models.JSONField(default=dict, blank=True)
    description   = models.TextField(blank=True)
    thumbnail_url = models.URLField(blank=True)
    post_suggestion = models.TextField(
        blank=True,
        help_text="Suggestion pulled from the latest generated post (caption/short ad).",
    )

    status        = models.CharField(max_length=20, choices=STATUS_CHOICES, default="draft")
    fb_video_id   = models.CharField(max_length=255, blank=True)
    fb_reel_id    = models.CharField(max_length=255, blank=True)
    error_message = models.TextField(blank=True)
    scheduled_for = models.DateTimeField(null=True, blank=True)
    published_at  = models.DateTimeField(null=True, blank=True)
    created_at    = models.DateTimeField(auto_now_add=True)

    def clean(self):
        super().clean()
        if self.video_url:
            lower = self.video_url.lower()
            blocked = ["youtube.com", "youtu.be", "facebook.com", "instagram.com", "tiktok.com", "vimeo.com"]
            host = urlparse(lower).netloc
            if any(b in host for b in blocked):
                raise ValidationError({
                    "video_url": "Use a direct public MP4/video URL, not a YouTube or social media page URL."
                })

    def save(self, *args, **kwargs):
        if not self.slug and self.product_id:
            self.slug = _make_slug(
                self.product.slug or self.product.name,
                FacebookReel, "reel"
            )
        super().save(*args, **kwargs)

    @property
    def version_label(self):
        return f"-{self.version}"

    def __str__(self):
        return self.slug or f"Reel – {self.product} ({self.status})"

    class Meta:
        ordering = ["-created_at"]


# ─────────────────────────────────────────────────────────────────────────────
# Banner / Slideshow Image
# ─────────────────────────────────────────────────────────────────────────────

class BannerVideo(models.Model):
    """
    Animated GIF / promotional banner generated from product images.
    Generated by BannerVideoService using PIL, uploaded to Cloudinary.
    """
    STATUS_CHOICES = [("draft","Draft"),("processing","Processing"),
                      ("published","Published"),("failed","Failed")]

    product       = models.ForeignKey(Product, on_delete=models.CASCADE,
                                      related_name="banner_videos")
    facebook_page = models.ForeignKey(FacebookPage, on_delete=models.CASCADE)
    slug          = models.SlugField(max_length=150, unique=True, blank=True)
    version       = models.PositiveSmallIntegerField(default=0)

    video_url     = models.URLField(blank=True,
                                    help_text="Cloudinary URL of the generated GIF/banner")
    ai_video_banner_url = models.URLField(max_length=500, blank=True, default="",
                                        help_text="Cloudinary URL of the AI-generated video banner.")
    banner_image  = CloudinaryField("banner_image", folder="car_earth/banners",
                                    blank=True, null=True)
    poster_url    = models.URLField(
        blank=True,
        help_text="Cloudinary URL of the generated poster (JPEG) used when publishing.",
    )
    ai_prompt    = models.TextField(
        blank=True,
        help_text="AI prompt used to describe this banner/video (for auditing).",
    )
    caption       = models.TextField(blank=True)

    status        = models.CharField(max_length=20, choices=STATUS_CHOICES, default="draft")
    fb_post_id    = models.CharField(max_length=255, blank=True)
    error_message = models.TextField(blank=True)
    created_at    = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.slug and self.product_id:
            self.slug = _make_slug(
                self.product.slug or self.product.name,
                BannerVideo, "banner"
            )
        super().save(*args, **kwargs)

    @property
    def version_label(self):
        return f"-{self.version}"

    def __str__(self):
        return self.slug or f"Banner – {self.product} ({self.status})"

    class Meta:
        ordering = ["-created_at"]


# ─────────────────────────────────────────────────────────────────────────────
# Facebook Ads
# ─────────────────────────────────────────────────────────────────────────────

class AdAccount(models.Model):
    name          = models.CharField(max_length=255)
    ad_account_id = models.CharField(max_length=50, unique=True,
                                     help_text="Format: act_XXXXXXXXXX")
    app_id        = models.CharField(max_length=50)
    app_secret    = models.CharField(max_length=255)
    access_token  = models.TextField()
    active        = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.name} ({self.ad_account_id})"


class AdCampaign(models.Model):
    OBJECTIVE_CHOICES = [
        ("OUTCOME_TRAFFIC","Traffic"),("OUTCOME_ENGAGEMENT","Engagement"),
        ("OUTCOME_LEADS","Lead Generation"),("OUTCOME_AWARENESS","Brand Awareness"),
        ("OUTCOME_SALES","Sales"),
    ]
    STATUS_CHOICES = [("draft","Draft"),("active","Active"),("paused","Paused"),
                      ("completed","Completed"),("failed","Failed")]

    product        = models.ForeignKey(Product, on_delete=models.CASCADE,
                                       related_name="ad_campaigns")
    ad_account     = models.ForeignKey(AdAccount, on_delete=models.CASCADE)
    generated_post = models.ForeignKey("GeneratedPost", on_delete=models.SET_NULL,
                                       null=True, blank=True)
    slug           = models.SlugField(max_length=150, unique=True, blank=True)
    version        = models.PositiveSmallIntegerField(default=0)

    name             = models.CharField(max_length=255, blank=True)
    objective        = models.CharField(max_length=50, choices=OBJECTIVE_CHOICES,
                                        default="OUTCOME_ENGAGEMENT")
    daily_budget     = models.DecimalField(max_digits=10, decimal_places=2, default=100.00)
    start_time       = models.DateTimeField(null=True, blank=True)
    end_time         = models.DateTimeField(null=True, blank=True)

    ad_headline      = models.CharField(max_length=255, blank=True)
    ad_body          = models.TextField(blank=True)
    ad_description   = models.CharField(max_length=255, blank=True)
    cta_button       = models.CharField(max_length=30, default="CONTACT_US")

    target_location  = models.CharField(max_length=255, default="Dhaka, Bangladesh")
    target_age_min   = models.PositiveSmallIntegerField(default=22)
    target_age_max   = models.PositiveSmallIntegerField(default=55)
    target_interests = models.TextField(blank=True)

    status         = models.CharField(max_length=20, choices=STATUS_CHOICES, default="draft")
    fb_campaign_id = models.CharField(max_length=100, blank=True)
    fb_adset_id    = models.CharField(max_length=100, blank=True)
    fb_ad_id       = models.CharField(max_length=100, blank=True)
    fb_creative_id = models.CharField(max_length=100, blank=True)
    ai_content_json = models.JSONField(default=dict, blank=True)
    error_message  = models.TextField(blank=True)
    created_at     = models.DateTimeField(auto_now_add=True)
    updated_at     = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        if not self.slug and self.product_id:
            self.slug = _make_slug(
                self.product.slug or self.product.name,
                AdCampaign, "ad"
            )
        super().save(*args, **kwargs)

    @property
    def version_label(self):
        return f"-{self.version}"

    def __str__(self):
        return self.slug or f"Ad – {self.product} ({self.status})"

    class Meta:
        ordering = ["-created_at"]


# ─────────────────────────────────────────────────────────────────────────────
# Facebook Catalog
# ─────────────────────────────────────────────────────────────────────────────

class FacebookCatalog(models.Model):
    name         = models.CharField(max_length=255)
    catalog_id   = models.CharField(max_length=50, unique=True)
    access_token = models.TextField()
    active       = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.name} ({self.catalog_id})"


class CatalogListing(models.Model):
    AVAILABILITY_CHOICES = [
        ("in stock","In Stock"),
        ("available for order","Available for Order"),
        ("out of stock","Out of Stock"),
    ]
    CONDITION_CHOICES = [("used","Used"),("refurbished","Refurbished"),("new","New")]
    STATUS_CHOICES    = [("pending","Pending"),("synced","Synced"),
                         ("failed","Failed"),("deleted","Deleted")]

    product        = models.ForeignKey(Product, on_delete=models.CASCADE,
                                       related_name="catalog_listings")
    catalog        = models.ForeignKey(FacebookCatalog, on_delete=models.CASCADE,
                                       related_name="listings")
    slug           = models.SlugField(max_length=150, unique=True, blank=True)
    version        = models.PositiveSmallIntegerField(default=0)

    fb_item_id     = models.CharField(max_length=100, blank=True)
    title          = models.CharField(max_length=255, blank=True)
    description    = models.TextField(blank=True)
    price_bdt      = models.CharField(max_length=50, blank=True)
    image_url      = models.URLField(blank=True)
    image_alt_text = models.CharField(max_length=255, blank=True)
    ai_content_json = models.JSONField(default=dict, blank=True)
    availability   = models.CharField(max_length=30, choices=AVAILABILITY_CHOICES,
                                      default="in stock")
    condition      = models.CharField(max_length=20, choices=CONDITION_CHOICES, default="used")
    url            = models.URLField(blank=True)

    status     = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    synced_at  = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.slug and self.product_id:
            self.slug = _make_slug(
                self.product.slug or self.product.name,
                CatalogListing, "listing"
            )
        super().save(*args, **kwargs)

    @property
    def version_label(self):
        return f"-{self.version}"

    def __str__(self):
        return self.slug or f"Listing – {self.product} ({self.status})"

    class Meta:
        ordering = ["-created_at"]


# ─────────────────────────────────────────────────────────────────────────────
# Facebook Groups
# ─────────────────────────────────────────────────────────────────────────────

class FacebookGroup(models.Model):
    name         = models.CharField(max_length=255)
    group_id     = models.CharField(max_length=50, blank=True, help_text="Numeric Facebook Group ID")
    group_url    = models.URLField()
    notes        = models.CharField(max_length=255, blank=True)
    post_as_page = models.BooleanField(default=True, help_text="If true, posts as the Page. If false, posts as the User (requires User token).")
    active       = models.BooleanField(default=True)

    def __str__(self):
        return self.name


class GroupPostQueue(models.Model):
    STATUS_CHOICES = [("pending","Pending"),("posted","Posted manually"),("skipped","Skipped")]

    product        = models.ForeignKey(Product, on_delete=models.CASCADE,
                                       related_name="group_queue")
    group          = models.ForeignKey(FacebookGroup, on_delete=models.CASCADE)
    generated_post = models.ForeignKey(GeneratedPost, on_delete=models.SET_NULL,
                                       null=True, blank=True)
    slug           = models.SlugField(max_length=150, unique=True, blank=True)
    version        = models.PositiveSmallIntegerField(default=0)

    post_text     = models.TextField(blank=True)
    ai_content_json = models.JSONField(default=dict, blank=True)
    status        = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    scheduled_for = models.DateTimeField(null=True, blank=True)
    posted_at     = models.DateTimeField(null=True, blank=True)
    notes         = models.TextField(blank=True)
    created_at    = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.slug and self.product_id:
            grp = slugify(self.group.name)[:20] if self.group_id else "group"
            self.slug = _make_slug(
                f"{self.product.slug or self.product.name}-{grp}",
                GroupPostQueue, "grp"
            )
        super().save(*args, **kwargs)

    @property
    def version_label(self):
        return f"-{self.version}"

    def __str__(self):
        return self.slug or f"GroupPost – {self.product} → {self.group} ({self.status})"

    class Meta:
        ordering = ["scheduled_for", "-created_at"]
        verbose_name = "Group Post Queue Item"
        verbose_name_plural = "Group Post Queue"
