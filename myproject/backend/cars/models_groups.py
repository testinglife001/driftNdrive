"""
FB Group Post Automation Models for Django 'cars' app.
Merges "Draft & Assist" Human-in-the-Loop with Stealth Intelligence.
"""
import uuid
from django.db import models
from django.utils import timezone
from datetime import timedelta
import random


class GroupHealthStatus(models.TextChoices):
    HEALTHY = "healthy", "Healthy"
    WARNING = "warning", "Warning"
    DEAD = "dead", "Dead"
    BLOCKED = "blocked", "Blocked"


class FbGroup(models.Model):
    """Facebook group with health monitoring and warm-up tracking."""
    url = models.URLField(unique=True)
    name = models.CharField(max_length=255, blank=True)
    group_id = models.CharField(max_length=100, blank=True)
    category = models.CharField(
        max_length=50,
        choices=[
            ("cars_general", "Cars General"),
            ("cars_brand", "Cars Brand Specific"),
            ("cars_vintage", "Vintage/Reconditioned"),
            ("general", "General"),
            ("other", "Other"),
        ],
        default="general",
    )

    # Health & Compliance
    is_active = models.BooleanField(default=True)
    health_status = models.CharField(
        max_length=20,
        choices=GroupHealthStatus.choices,
        default=GroupHealthStatus.HEALTHY,
    )
    health_score = models.FloatField(default=100.0, help_text="0-100 aggregate health score")
    consecutive_zero_click_days = models.PositiveIntegerField(default=0)
    last_post_at = models.DateTimeField(null=True, blank=True)
    last_user_engagement_at = models.DateTimeField(null=True, blank=True)
    warmup_engagements_required = models.PositiveIntegerField(default=1, help_text="Manual likes/comments needed before posting")
    warmup_engagements_done = models.PositiveIntegerField(default=0)
    engagement_required_until = models.DateTimeField(null=True, blank=True)

    # Analytics
    total_posts = models.PositiveIntegerField(default=0)
    total_clicks = models.PositiveIntegerField(default=0)
    avg_clicks_per_post = models.FloatField(default=0.0)
    best_posting_hour = models.PositiveIntegerField(null=True, blank=True, help_text="Hour with highest engagement (0-23)")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-health_score", "-created_at"]
        verbose_name = "FB Group"
        verbose_name_plural = "FB Groups"

    def __str__(self):
        return f"{self.name or self.url} [{self.health_status.label}]"

    def needs_warmup(self):
        """Check if group requires manual warm-up engagements before next post."""
        if self.warmup_engagements_done >= self.warmup_engagements_required:
            return False
        if self.last_user_engagement_at and self.last_user_engagement_at > timezone.now() - timedelta(days=7):
            return False
        return True

    def update_health_score(self):
        """Recalculate health score based on recent performance."""
        seven_days = timezone.now() - timedelta(days=7)
        recent_posts = self.group_posts.filter(posted_at__gte=seven_days, status="posted")
        recent_count = recent_posts.count()
        recent_clicks = recent_posts.aggregate(models.Sum("clicks"))["clicks__sum"] or 0

        if recent_count == 0:
            self.consecutive_zero_click_days += 1
        else:
            self.consecutive_zero_click_days = 0
            self.avg_clicks_per_post = recent_clicks / recent_count

        # Auto-disable dead groups
        if self.consecutive_zero_click_days >= 7:
            self.health_status = GroupHealthStatus.DEAD
            self.is_active = False
        elif self.avg_clicks_per_post < 1 and recent_count >= 3:
            self.health_status = GroupHealthStatus.WARNING
        else:
            self.health_status = GroupHealthStatus.HEALTHY

        self.health_score = max(0, 100 - (self.consecutive_zero_click_days * 10))
        self.save(update_fields=[
            "health_status", "health_score", "consecutive_zero_click_days",
            "avg_clicks_per_post", "is_active",
        ])


class PostStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    SCHEDULED = "scheduled", "Scheduled"
    ASSIST_READY = "assist_ready", "Assist Ready"
    WARMUP_REQUIRED = "warmup_required", "Warmup Required"
    POSTED = "posted", "Posted"
    SKIPPED = "skipped", "Skipped"
    FAILED = "failed", "Failed"
    RATE_LIMITED = "rate_limited", "Rate Limited"


class CarGroupPost(models.Model):
    """Tracks each car post to each FB group with unique caption variation."""
    car = models.ForeignKey(
        "cars.Car",
        on_delete=models.CASCADE,
        related_name="group_posts",
    )
    group = models.ForeignKey(
        FbGroup,
        on_delete=models.CASCADE,
        related_name="group_posts",
    )

    # Unique content per group (anti-spam)
    caption_variation = models.TextField(blank=True)
    image_urls = models.JSONField(default=list, blank=True)
    variation_key = models.CharField(max_length=50, blank=True, help_text="A/B test variant label (A/B/C)")

    # Scheduling & Rate Limiting
    status = models.CharField(
        max_length=20,
        choices=PostStatus.choices,
        default=PostStatus.DRAFT,
    )
    scheduled_at = models.DateTimeField(null=True, blank=True, db_index=True)
    attempted_at = models.DateTimeField(null=True, blank=True)
    posted_at = models.DateTimeField(null=True, blank=True)
    retry_after = models.DateTimeField(null=True, blank=True)

    # FB Post Result
    fb_post_id = models.CharField(max_length=100, blank=True)
    post_url = models.URLField(blank=True)
    error_message = models.TextField(blank=True)
    assistant_note = models.TextField(blank=True, help_text="Notes from extension/bot")

    # Engagement Metrics
    clicks = models.PositiveIntegerField(default=0)
    likes = models.PositiveIntegerField(default=0)
    comments = models.PositiveIntegerField(default=0)
    shares = models.PositiveIntegerField(default=0)

    # Bot/Extension Tracking
    processed_by = models.CharField(max_length=50, blank=True, help_text="bot_account_id or extension_session_id")
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-scheduled_at", "-created_at"]
        indexes = [
            models.Index(fields=["status", "scheduled_at"]),
            models.Index(fields=["car", "group", "status"]),
        ]
        verbose_name = "Car Group Post"
        verbose_name_plural = "Car Group Posts"

    def __str__(self):
        return f"{self.car} -> {self.group.name} ({self.status})"

    @property
    def engagement_score(self):
        return self.likes + (self.comments * 2) + (self.shares * 3) + self.clicks


class FbAccount(models.Model):
    """Account pool for stealth bot with health tracking."""
    STATUS_CHOICES = [
        ("active", "Active"),
        ("banned", "Banned"),
        ("quarantine", "Quarantine"),
        ("suspended", "Suspended"),
    ]

    name = models.CharField(max_length=100)
    username = models.CharField(max_length=100, blank=True)
    session_path = models.CharField(max_length=255, help_text="Path to saved browser session JSON")
    proxy_url = models.URLField(blank=True, help_text="Proxy for this account (residential)")

    # Health
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="active")
    health_score = models.FloatField(default=100.0)
    last_used_at = models.DateTimeField(null=True, blank=True)
    last_success_at = models.DateTimeField(null=True, blank=True)
    consecutive_failures = models.PositiveIntegerField(default=0)
    total_posts = models.PositiveIntegerField(default=0)
    total_success = models.PositiveIntegerField(default=0)

    # Quarantine
    quarantine_until = models.DateTimeField(null=True, blank=True)
    ban_reason = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-health_score", "-last_used_at"]

    def __str__(self):
        return f"{self.name} ({self.status}, health={self.health_score})"

    def is_available(self):
        if self.status in ("banned", "suspended"):
            return False
        if self.quarantine_until and self.quarantine_until > timezone.now():
            return False
        return True

    def record_success(self):
        self.total_posts += 1
        self.total_success += 1
        self.consecutive_failures = 0
        self.last_success_at = timezone.now()
        self.health_score = min(100, self.health_score + 5)
        self.save(update_fields=[
            "total_posts", "total_success", "consecutive_failures",
            "last_success_at", "health_score",
        ])

    def record_failure(self, reason=""):
        self.consecutive_failures += 1
        self.health_score = max(0, self.health_score - 15)
        if self.consecutive_failures >= 3:
            self.status = "quarantine"
            self.quarantine_until = timezone.now() + timedelta(days=7)
            self.ban_reason = reason
        self.save(update_fields=[
            "consecutive_failures", "health_score", "status",
            "quarantine_until", "ban_reason",
        ])


class GroupEngagementLog(models.Model):
    """Track manual warm-up engagements (likes/comments) before posting."""
    group = models.ForeignKey(FbGroup, on_delete=models.CASCADE, related_name="engagement_logs")
    engagement_type = models.CharField(
        max_length=20,
        choices=[("like", "Like"), ("comment", "Comment"), ("share", "Share")],
    )
    post_url = models.URLField(blank=True)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.engagement_type} on {self.group.name} at {self.created_at}"


class GroupComplianceLog(models.Model):
    """Compliance and audit log for all group posting activities."""
    group = models.ForeignKey(FbGroup, on_delete=models.SET_NULL, null=True, blank=True)
    account = models.ForeignKey(FbAccount, on_delete=models.SET_NULL, null=True, blank=True)
    event_type = models.CharField(
        max_length=50,
        choices=[
            ("rate_limit_detected", "Rate Limit Detected"),
            ("page_blocked", "Page Blocked"),
            ("captcha_triggered", "Captcha Triggered"),
            ("health_changed", "Health Changed"),
            ("dead_group_disabled", "Dead Group Auto-Disabled"),
            ("warmup_required", "Warmup Required"),
            ("account_rotated", "Account Rotated"),
            ("proxy_failed", "Proxy Failed"),
            ("post_success", "Post Success"),
            ("post_failed", "Post Failed"),
        ],
    )
    details = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["event_type", "created_at"]),
        ]

    def __str__(self):
        return f"{self.event_type} - {self.group or 'N/A'}"

