"""
Group Draft & Assist Service for FB Group Post Automation.
Handles caption variation, queue building, and draft assistant API logic.
"""
import random
import string
from datetime import timedelta, datetime
from django.utils import timezone
from django.db.models import Count, Sum, Q, F
from django.conf import settings

from ..models_groups import (
    FbGroup, CarGroupPost, GroupComplianceLog,
    PostStatus, GroupHealthStatus,
)


class CaptionVariator:
    """Generate unique caption variations per group from a base caption."""

    OPENING_LINES = [
        "Just arrived at our Dhaka showroom!",
        "Fresh import now available in Baridhara!",
        "Premium reconditioned unit just landed!",
        "Exclusive offering for Dhaka's elite buyers!",
        "Direct from auction to our showroom!",
    ]

    CLOSING_LINES = [
        "Call now for a test drive!",
        "DM us for pricing details!",
        "Visit our Baridhara showroom today!",
        "Limited stock - grab it before it's gone!",
        "Financing available with easy EMIs!",
    ]

    EMOJI_SETS = [
        ["", "", "", "", ""],
        ["", "", "", "", ""],
        ["", "", "", "", ""],
        ["", "", "", "", ""],
    ]

    CTAS = [
        "Contact us: 01712-345678",
        "WhatsApp: 01712-345678",
        "Visit: Baridhara, Dhaka",
        "Call: 01712-345678",
    ]

    @classmethod
    def generate_variations(cls, base_caption: str, hashtags: list, count: int = 3):
        """Generate N unique caption variations from a base caption."""
        variations = []
        for i in range(count):
            variant_label = string.ascii_uppercase[i] if i < 26 else f"V{i}"
            caption = cls._build_variation(base_caption, hashtags, variant_label)
            variations.append({
                "key": variant_label,
                "caption": caption,
            })
        return variations

    @classmethod
    def _build_variation(cls, base_caption: str, hashtags: list, variant: str):
        parts = []

        # Random opening
        opening = random.choice(cls.OPENING_LINES)
        parts.append(opening)
        parts.append("")

        # Base content (shuffle sentences)
        sentences = [s.strip() for s in base_caption.split(".") if s.strip()]
        random.shuffle(sentences)
        parts.append(". ".join(sentences) + ".")
        parts.append("")

        # Emoji burst
        emojis = random.choice(cls.EMOJI_SETS)
        parts.append(" ".join(emojis))
        parts.append("")

        # Random CTA
        cta = random.choice(cls.CTAS)
        parts.append(cta)
        parts.append("")

        # Hashtags (shuffle + rotate)
        shuffled_tags = hashtags.copy() if hashtags else []
        random.shuffle(shuffled_tags)
        parts.append(" ".join(shuffled_tags[:8]))

        return "\n".join(parts)


class DraftQueueBuilder:
    """Build a daily posting queue respecting hard rate limits and group health."""

    MAX_GROUPS_PER_DAY = 8
    MIN_GAP_MINUTES = 10
    BUSINESS_HOURS_START = 9
    BUSINESS_HOURS_END = 21

    @classmethod
    def build_daily_queue(cls, car, max_groups=None):
        """
        Create scheduled CarGroupPost records for a car.
        Returns list of created CarGroupPost IDs.
        """
        max_groups = max_groups or cls.MAX_GROUPS_PER_DAY

        # Select healthy, active groups
        groups = FbGroup.objects.filter(
            is_active=True,
            health_status__in=[GroupHealthStatus.HEALTHY, GroupHealthStatus.WARNING],
        ).order_by("-health_score", "-avg_clicks_per_post")[:max_groups]

        if not groups.exists():
            return []

        # Generate caption variations
        base_caption = car.generated_post or car.title
        hashtags = car.hashtags or []
        variations = CaptionVariator.generate_variations(base_caption, hashtags, count=min(len(groups), 3))

        # Build randomized time slots within business hours
        slots = cls._generate_time_slots(len(groups))

        created_posts = []
        image_urls = cls._get_image_urls(car)

        for idx, group in enumerate(groups):
            variant = variations[idx % len(variations)]

            # Check if group needs warm-up
            needs_warmup = group.needs_warmup()
            initial_status = PostStatus.WARMUP_REQUIRED if needs_warmup else PostStatus.SCHEDULED

            post = CarGroupPost.objects.create(
                car=car,
                group=group,
                caption_variation=variant["caption"],
                image_urls=image_urls,
                variation_key=variant["key"],
                status=initial_status,
                scheduled_at=slots[idx],
            )
            created_posts.append(post.id)

            if needs_warmup:
                group.engagement_required_until = timezone.now() + timedelta(days=1)
                group.save(update_fields=["engagement_required_until"])

        return created_posts

    @classmethod
    def _generate_time_slots(cls, count):
        """Generate random time slots with minimum gaps."""
        now = timezone.now()
        base = now.replace(hour=cls.BUSINESS_HOURS_START, minute=0, second=0, microsecond=0)
        if base < now:
            base = now + timedelta(minutes=cls.MIN_GAP_MINUTES)

        slots = []
        for i in range(count):
            gap = cls.MIN_GAP_MINUTES + random.randint(0, 20)
            slot = base + timedelta(minutes=gap * i + random.randint(0, 5))
            # Cap at business hours
            if slot.hour >= cls.BUSINESS_HOURS_END:
                slot = slot.replace(hour=cls.BUSINESS_HOURS_START) + timedelta(days=1)
            slots.append(slot)

        random.shuffle(slots)
        return sorted(slots)

    @classmethod
    def _get_image_urls(cls, car):
        """Extract image URLs from car model."""
        urls = []
        if car.main_image:
            try:
                urls.append(car.main_image.url)
            except Exception:
                pass
        if car.image_url:
            urls.append(car.image_url)
        return urls


class DraftAssistantAPI:
    """API logic for the extension/bot to fetch next draft and report back."""

    GLOBAL_RATE_LIMIT_HOURS = 24
    MAX_DAILY_POSTS = 8
    MIN_GAP_MINUTES = 10

    @classmethod
    def get_next_draft(cls, for_bot=False):
        """
        Fetch the next scheduled draft ready for posting.
        Enforces rate limits, warm-up checks, and health status.
        Returns CarGroupPost or None.
        """
        now = timezone.now()

        # Check global rate-limit pause
        recent_rate_limit = GroupComplianceLog.objects.filter(
            event_type="rate_limit_detected",
            created_at__gte=now - timedelta(hours=cls.GLOBAL_RATE_LIMIT_HOURS),
        ).exists()
        if recent_rate_limit:
            return None, "Global rate limit active. Paused for 24h."

        # Check daily cap
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        today_count = CarGroupPost.objects.filter(
            status__in=[PostStatus.POSTED, PostStatus.ASSIST_READY],
            attempted_at__gte=today_start,
        ).count()
        if today_count >= cls.MAX_DAILY_POSTS:
            return None, f"Daily cap reached ({cls.MAX_DAILY_POSTS})."

        # Check minimum gap
        last_post = CarGroupPost.objects.filter(
            status__in=[PostStatus.POSTED, PostStatus.ASSIST_READY],
            attempted_at__isnull=False,
        ).order_by("-attempted_at").first()
        if last_post and last_post.attempted_at:
            minutes_since = (now - last_post.attempted_at).total_seconds() / 60
            if minutes_since < cls.MIN_GAP_MINUTES:
                return None, f"Minimum gap not met ({cls.MIN_GAP_MINUTES} min)."

        # Find next eligible draft
        queryset = CarGroupPost.objects.filter(
            status__in=[PostStatus.SCHEDULED, PostStatus.ASSIST_READY],
            scheduled_at__lte=now + timedelta(minutes=5),
        ).select_related("group", "car").order_by("scheduled_at")

        for draft in queryset:
            group = draft.group
            if not group.is_active:
                continue
            if group.needs_warmup() and not for_bot:
                draft.status = PostStatus.WARMUP_REQUIRED
                draft.save(update_fields=["status"])
                continue
            if group.health_status == GroupHealthStatus.DEAD:
                continue

            # Mark as assist ready
            draft.status = PostStatus.ASSIST_READY
            draft.attempted_at = now
            draft.save(update_fields=["status", "attempted_at"])
            return draft, None

        return None, "No eligible drafts found."

    @classmethod
    def report_back(cls, draft_id, result, post_url="", error="", fb_post_id=""):
        """
        Report result from extension/bot.
        result: posted | skipped | failed | rate_limited
        """
        now = timezone.now()
        try:
            draft = CarGroupPost.objects.select_related("group").get(pk=draft_id)
        except CarGroupPost.DoesNotExist:
            return False, "Draft not found"

        if result == "posted":
            draft.status = PostStatus.POSTED
            draft.posted_at = now
            draft.post_url = post_url
            draft.fb_post_id = fb_post_id
            draft.error_message = ""
            draft.group.last_post_at = now
            draft.group.total_posts += 1
            draft.group.save(update_fields=["last_post_at", "total_posts"])

        elif result == "skipped":
            draft.status = PostStatus.SKIPPED
            draft.error_message = error or "User skipped"

        elif result == "failed":
            draft.status = PostStatus.FAILED
            draft.error_message = error or "Unknown failure"
            draft.group.consecutive_zero_click_days += 1
            draft.group.save(update_fields=["consecutive_zero_click_days"])

        elif result == "rate_limited":
            draft.status = PostStatus.RATE_LIMITED
            draft.error_message = error or "Rate limited by Facebook"
            draft.retry_after = now + timedelta(hours=cls.GLOBAL_RATE_LIMIT_HOURS)
            GroupComplianceLog.objects.create(
                group=draft.group,
                event_type="rate_limit_detected",
                details={"draft_id": draft_id, "error": error},
            )

        draft.save()
        return True, "OK"

    @classmethod
    def record_engagement(cls, group_id, engagement_type, post_url=""):
        """Record a manual warm-up engagement for a group."""
        from ..models_groups import GroupEngagementLog
        try:
            group = FbGroup.objects.get(pk=group_id)
        except FbGroup.DoesNotExist:
            return False, "Group not found"

        GroupEngagementLog.objects.create(
            group=group,
            engagement_type=engagement_type,
            post_url=post_url,
        )
        group.warmup_engagements_done += 1
        group.last_user_engagement_at = timezone.now()
        group.save(update_fields=["warmup_engagements_done", "last_user_engagement_at"])

        return True, "Engagement recorded"

    @classmethod
    def get_manual_copy(cls, draft_id):
        """Return plain text + image links for manual fallback."""
        try:
            draft = CarGroupPost.objects.select_related("car", "group").get(pk=draft_id)
        except CarGroupPost.DoesNotExist:
            return None

        return {
            "draft_id": draft.id,
            "group_name": draft.group.name,
            "group_url": draft.group.url,
            "caption": draft.caption_variation,
            "image_urls": draft.image_urls,
            "hashtags": draft.car.hashtags,
            "car_title": draft.car.title,
            "car_price": str(draft.car.price),
        }

