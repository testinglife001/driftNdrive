"""
Models for Facebook Marketplace vehicle listing tracking.
"""
from django.db import models
from django.utils import timezone


class MarketplaceListingStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    QUEUED = "queued", "Queued"
    PROCESSING = "processing", "Processing"
    PENDING_REVIEW = "pending_review", "Pending Review"  # Human-in-the-loop
    PUBLISHED = "published", "Published"
    FAILED = "failed", "Failed"
    EXPIRED = "expired", "Expired"
    SOLD = "sold", "Sold"
    REMOVED = "removed", "Removed"


class MarketplacePlatform(models.TextChoices):
    FACEBOOK = "facebook", "Facebook Marketplace"
    OFFERUP = "offerup", "OfferUp"
    CRAIGSLIST = "craigslist", "Craigslist"


class MarketplaceListing(models.Model):
    """
    Tracks each vehicle listing attempt on Marketplace or other platforms.
    """
    automobile = models.ForeignKey(
        "Automobile",
        on_delete=models.CASCADE,
        related_name="marketplace_listings"
    )

    platform = models.CharField(
        max_length=20,
        choices=MarketplacePlatform.choices,
        default=MarketplacePlatform.FACEBOOK
    )

    status = models.CharField(
        max_length=20,
        choices=MarketplaceListingStatus.choices,
        default=MarketplaceListingStatus.DRAFT
    )

    # Listing identifiers
    listing_id = models.CharField(max_length=100, blank=True, default="")
    listing_url = models.URLField(blank=True, default="")
    permalink = models.URLField(blank=True, default="")

    # Content that was posted
    title = models.CharField(max_length=255, blank=True, default="")
    price = models.DecimalField(max_digits=15, decimal_places=2, null=True, blank=True)
    description = models.TextField(blank=True, default="")
    location = models.CharField(max_length=255, blank=True, default="")

    # Media
    image_urls = models.JSONField(default=list, blank=True)
    primary_image_url = models.URLField(blank=True, default="")

    # Vehicle specs at time of listing
    year = models.PositiveIntegerField(null=True, blank=True)
    make = models.CharField(max_length=100, blank=True, default="")
    model = models.CharField(max_length=100, blank=True, default="")
    mileage = models.PositiveIntegerField(null=True, blank=True)
    fuel_type = models.CharField(max_length=50, blank=True, default="")
    transmission = models.CharField(max_length=50, blank=True, default="")
    color = models.CharField(max_length=50, blank=True, default="")
    condition = models.CharField(max_length=50, blank=True, default="")

    # Execution tracking
    account_used = models.CharField(max_length=100, blank=True, default="")
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True, default="")

    # Error & debug
    error_log = models.TextField(blank=True, default="")
    screenshot_url = models.URLField(blank=True, default="")
    retry_count = models.PositiveIntegerField(default=0)
    max_retries = models.PositiveIntegerField(default=3)

    # Timing
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    published_at = models.DateTimeField(null=True, blank=True)
    last_checked_at = models.DateTimeField(null=True, blank=True)

    # Scheduling
    scheduled_for = models.DateTimeField(null=True, blank=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["automobile", "platform", "status"]),
            models.Index(fields=["status", "scheduled_for"]),
            models.Index(fields=["listing_id"]),
        ]

    def mark_queued(self):
        self.status = MarketplaceListingStatus.QUEUED
        self.save(update_fields=["status", "updated_at"])

    def mark_processing(self):
        self.status = MarketplaceListingStatus.PROCESSING
        self.save(update_fields=["status", "updated_at"])

    def mark_pending_review(self):
        self.status = MarketplaceListingStatus.PENDING_REVIEW
        self.save(update_fields=["status", "updated_at"])

    def mark_published(self, listing_id, listing_url):
        self.status = MarketplaceListingStatus.PUBLISHED
        self.listing_id = listing_id
        self.listing_url = listing_url
        self.published_at = timezone.now()
        self.error_log = ""
        self.save()

    def mark_failed(self, error_message):
        self.status = MarketplaceListingStatus.FAILED
        self.error_log = error_message
        self.retry_count += 1
        self.save()

    def mark_expired(self):
        self.status = MarketplaceListingStatus.EXPIRED
        self.save(update_fields=["status", "updated_at"])

    def mark_sold(self):
        self.status = MarketplaceListingStatus.SOLD
        self.save(update_fields=["status", "updated_at"])

    def should_retry(self):
        return self.retry_count < self.max_retries and self.status == MarketplaceListingStatus.FAILED

    def __str__(self):
        return f"[{self.platform}] {self.title or self.automobile.title} — {self.status}"


class MarketplaceAccount(models.Model):
    """
    Facebook/Marketplace accounts for rotation.
    """
    name = models.CharField(max_length=100)
    email = models.EmailField(blank=True, default="")
    session_state_path = models.CharField(max_length=255, blank=True, default="")
    is_active = models.BooleanField(default=True)
    is_banned = models.BooleanField(default=False)
    ban_reason = models.TextField(blank=True, default="")

    # Rate limiting
    last_used_at = models.DateTimeField(null=True, blank=True)
    daily_listing_count = models.PositiveIntegerField(default=0)
    daily_reset_at = models.DateTimeField(null=True, blank=True)

    # Proxy
    proxy_url = models.URLField(blank=True, default="")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-last_used_at"]

    def is_available(self):
        if not self.is_active or self.is_banned:
            return False
        # Check daily limit (max 5 listings per day)
        if self.daily_reset_at and timezone.now() < self.daily_reset_at:
            return self.daily_listing_count < 5
        return True

    def record_usage(self):
        from django.utils import timezone
        now = timezone.now()
        if not self.daily_reset_at or now >= self.daily_reset_at:
            self.daily_listing_count = 1
            self.daily_reset_at = now + timezone.timedelta(days=1)
        else:
            self.daily_listing_count += 1
        self.last_used_at = now
        self.save()

    def __str__(self):
        return f"{self.name} ({'active' if self.is_active else 'inactive'})"

