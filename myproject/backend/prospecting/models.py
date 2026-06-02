# prospecting/models.py
from django.conf import settings
from django.db import models
from django.utils import timezone


class ProspectWatchSource(models.Model):
    SOURCE_CHOICES = [("facebook_group", "Facebook Group")]

    workspace = models.ForeignKey(
        "collaboration.Workspace",
        on_delete=models.CASCADE,
        related_name="prospect_watch_sources",
        null=True, blank=True,
    )
    name         = models.CharField(max_length=255)
    source_type  = models.CharField(max_length=32, choices=SOURCE_CHOICES, default="facebook_group")
    external_id  = models.CharField(max_length=255, blank=True, null=True)
    source_url   = models.URLField(max_length=1000)
    is_active    = models.BooleanField(default=True)
    polling_hint = models.JSONField(default=dict, blank=True)
    created_at   = models.DateTimeField(default=timezone.now)
    updated_at   = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class ProspectKeywordRule(models.Model):
    MATCH_CHOICES  = [("include", "Include"), ("exclude", "Exclude")]
    INTENT_CHOICES = [
        ("buy", "Buy"), ("rent", "Rent"),
        ("service", "Service"), ("sell", "Sell"), ("unknown", "Unknown"),
    ]

    workspace   = models.ForeignKey(
        "collaboration.Workspace",
        on_delete=models.CASCADE,
        related_name="prospect_keyword_rules",
        null=True, blank=True,
    )
    phrase      = models.CharField(max_length=255)
    match_type  = models.CharField(max_length=16, choices=MATCH_CHOICES, default="include")
    intent_hint = models.CharField(max_length=16, choices=INTENT_CHOICES, default="unknown")
    weight      = models.IntegerField(default=10)
    is_active   = models.BooleanField(default=True)
    created_at  = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-weight", "phrase"]

    def __str__(self):
        return f"{self.phrase} ({self.match_type})"


class ProspectSignal(models.Model):
    TEMPERATURE_CHOICES = [
        ("hot",  "Hot"),
        ("warm", "Warm"),
        ("cold", "Cold"),
    ]
    STATUS_CHOICES = [
        ("new",        "New"),
        ("contacted",  "Contacted"),
        ("replied",    "Replied"),
        ("converted",  "Converted"),
        ("dismissed",  "Dismissed"),
    ]

    # ── Raw content ──────────────────────────────────────────────────────────
    raw_text        = models.TextField()
    normalized_text = models.TextField(blank=True)

    # ── Source ───────────────────────────────────────────────────────────────
    post_url       = models.URLField(max_length=2000)
    source_post_id = models.CharField(max_length=255, db_index=True, blank=True, default="")
    dedupe_key     = models.CharField(max_length=255, unique=True)
    group_name     = models.CharField(max_length=255, blank=True, null=True)
    author_name    = models.CharField(max_length=255, blank=True, null=True)

    # ── AI results ───────────────────────────────────────────────────────────
    detected_intent = models.CharField(max_length=16, default="unknown")
    confidence      = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    vehicle_model   = models.CharField(max_length=100, blank=True, null=True)
    budget_text     = models.CharField(max_length=255, blank=True, null=True)
    ai_summary      = models.TextField(blank=True, null=True)
    suggested_reply = models.TextField(blank=True, null=True)

    # ── Scoring ──────────────────────────────────────────────────────────────
    lead_score       = models.IntegerField(default=0)
    lead_temperature = models.CharField(max_length=10, default="cold", choices=TEMPERATURE_CHOICES)

    # ── Follow-up tracking ───────────────────────────────────────────────────
    follow_up_sent   = models.BooleanField(default=False)
    last_contacted_at = models.DateTimeField(null=True, blank=True)
    last_alert_sent  = models.DateTimeField(null=True, blank=True)

    # ── Status ───────────────────────────────────────────────────────────────
    status     = models.CharField(max_length=16, default="new", choices=STATUS_CHOICES)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"[{self.lead_temperature.upper()}] {self.raw_text[:60]}"


class ProspectAlert(models.Model):
    CHANNEL_CHOICES  = [("whatsapp", "WhatsApp"), ("webhook", "Webhook")]
    DELIVERY_CHOICES = [("pending", "Pending"), ("sent", "Sent"), ("failed", "Failed")]

    signal            = models.ForeignKey(ProspectSignal, on_delete=models.CASCADE, related_name="alerts")
    channel           = models.CharField(max_length=32, choices=CHANNEL_CHOICES, default="whatsapp")
    target            = models.CharField(max_length=255)
    payload           = models.JSONField(default=dict, blank=True)
    delivery_status   = models.CharField(max_length=16, choices=DELIVERY_CHOICES, default="pending")
    provider_message_id = models.CharField(max_length=255, blank=True, null=True)
    response_body     = models.JSONField(default=dict, blank=True)
    sent_at           = models.DateTimeField(blank=True, null=True)
    created_at        = models.DateTimeField(default=timezone.now)

    def __str__(self):
        return f"{self.channel} → {self.target} ({self.delivery_status})"


class ProspectReplyLog(models.Model):
    signal     = models.ForeignKey(ProspectSignal, on_delete=models.CASCADE, related_name="reply_logs")
    actor      = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    reply_text = models.TextField()
    sent_via   = models.CharField(max_length=32, blank=True, null=True)
    created_at = models.DateTimeField(default=timezone.now)

    def __str__(self):
        return f"Reply by {self.actor} on {self.created_at:%Y-%m-%d}"


class ProspectPendingReply(models.Model):
    signal     = models.ForeignKey(ProspectSignal, on_delete=models.CASCADE, related_name="pending_replies")
    reply_text = models.TextField()
    approved   = models.BooleanField(default=False)
    sent       = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)

    def __str__(self):
        return f"PendingReply #{self.id} | approved={self.approved} sent={self.sent}"
    