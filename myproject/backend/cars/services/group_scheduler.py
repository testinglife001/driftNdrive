"""
AI Scheduler for FB Group Posting.
Analyzes past performance to determine best posting times and group selection.
"""
import random
import logging
from datetime import timedelta, datetime
from collections import defaultdict
from django.utils import timezone
from django.db.models import Avg, Count, Sum, Q, F

from ..models_groups import FbGroup, CarGroupPost, PostStatus, GroupHealthStatus

logger = logging.getLogger(__name__)


class GroupScheduler:
    """Intelligent scheduler for group posting."""

    @classmethod
    def get_best_posting_times(cls, days_back=30):
        """
        Analyze past posts to find best posting hours.
        Returns dict: {hour: avg_clicks}
        """
        since = timezone.now() - timedelta(days=days_back)
        posts = CarGroupPost.objects.filter(
            status=PostStatus.POSTED,
            posted_at__gte=since,
        )

        hourly_stats = defaultdict(lambda: {"clicks": 0, "count": 0})
        for post in posts:
            hour = post.posted_at.hour
            hourly_stats[hour]["clicks"] += post.clicks
            hourly_stats[hour]["count"] += 1

        # Calculate average clicks per post for each hour
        best_times = {}
        for hour, stats in hourly_stats.items():
            avg_clicks = stats["clicks"] / max(stats["count"], 1)
            best_times[hour] = round(avg_clicks, 2)

        # Sort by performance
        return dict(sorted(best_times.items(), key=lambda x: x[1], reverse=True))

    @classmethod
    def get_top_performing_groups(cls, limit=20, days_back=30):
        """
        Get top performing groups by clicks per post in last N days.
        """
        since = timezone.now() - timedelta(days=days_back)

        groups = FbGroup.objects.filter(
            is_active=True,
            health_status__in=[GroupHealthStatus.HEALTHY, GroupHealthStatus.WARNING],
        ).annotate(
            recent_posts=Count(
                "group_posts",
                filter=Q(group_posts__status=PostStatus.POSTED, group_posts__posted_at__gte=since)
            ),
            recent_clicks=Sum(
                "group_posts__clicks",
                filter=Q(group_posts__status=PostStatus.POSTED, group_posts__posted_at__gte=since)
            ),
        )

        results = []
        for group in groups:
            avg_clicks = (group.recent_clicks or 0) / max(group.recent_posts, 1)
            results.append({
                "id": group.id,
                "name": group.name,
                "url": group.url,
                "health_score": group.health_score,
                "recent_posts": group.recent_posts,
                "recent_clicks": group.recent_clicks or 0,
                "avg_clicks_per_post": round(avg_clicks, 2),
                "best_hour": group.best_posting_hour,
            })

        return sorted(results, key=lambda x: x["avg_clicks_per_post"], reverse=True)[:limit]

    @classmethod
    def get_optimal_schedule(cls, car, max_groups=8):
        """
        Generate optimal posting schedule for a car.
        Considers best times and top performing groups.
        """
        best_times = cls.get_best_posting_times()
        top_groups = cls.get_top_performing_groups(limit=max_groups)

        if not top_groups:
            return []

        now = timezone.now()
        schedule = []

        for idx, group_data in enumerate(top_groups[:max_groups]):
            # Use group's best hour if known, otherwise use global best
            if group_data["best_hour"] is not None:
                hour = group_data["best_hour"]
            elif best_times:
                hour = list(best_times.keys())[idx % len(best_times)]
            else:
                hour = 10 + (idx % 10)  # Default: 10-19h

            # Schedule for next available day
            day_offset = idx // 3  # Max 3 posts per day
            scheduled_time = now.replace(hour=hour, minute=random.randint(0, 59), second=0, microsecond=0)
            scheduled_time += timedelta(days=day_offset)

            # Ensure minimum gap
            if schedule:
                last_time = schedule[-1]["scheduled_at"]
                if (scheduled_time - last_time).total_seconds() < 600:
                    scheduled_time = last_time + timedelta(minutes=10 + random.randint(0, 5))

            schedule.append({
                "group_id": group_data["id"],
                "group_name": group_data["name"],
                "scheduled_at": scheduled_time,
                "expected_performance": group_data["avg_clicks_per_post"],
            })

        return schedule

    @classmethod
    def get_ab_test_groups(cls, car_id, variant_count=2):
        """
        Split groups into subsets for A/B testing caption variants.
        """
        active_groups = list(FbGroup.objects.filter(
            is_active=True,
            health_status=GroupHealthStatus.HEALTHY,
        ).order_by("?"))  # Random order

        if not active_groups:
            return []

        # Split into equal-ish groups
        per_variant = max(1, len(active_groups) // variant_count)
        splits = []

        for i in range(variant_count):
            start = i * per_variant
            end = start + per_variant if i < variant_count - 1 else len(active_groups)
            splits.append(active_groups[start:end])

        return splits


class ABTestTracker:
    """Track A/B test results for caption variants."""

    @classmethod
    def get_variant_performance(cls, days_back=14):
        """
        Get performance metrics for each caption variant.
        """
        since = timezone.now() - timedelta(days=days_back)

        variants = CarGroupPost.objects.filter(
            status=PostStatus.POSTED,
            posted_at__gte=since,
            variation_key__isnull=False,
        ).exclude(variation_key="").values("variation_key").annotate(
            total_posts=Count("id"),
            total_clicks=Sum("clicks"),
            total_likes=Sum("likes"),
            total_comments=Sum("comments"),
            avg_engagement=Avg(F("likes") + F("comments") * 2 + F("shares") * 3),
        )

        results = []
        for v in variants:
            results.append({
                "variant": v["variation_key"],
                "posts": v["total_posts"],
                "clicks": v["total_clicks"] or 0,
                "likes": v["total_likes"] or 0,
                "comments": v["total_comments"] or 0,
                "avg_engagement": round(v["avg_engagement"] or 0, 2),
                "ctr": round((v["total_clicks"] or 0) / max(v["total_posts"], 1) * 100, 2),
            })

        return sorted(results, key=lambda x: x["avg_engagement"], reverse=True)

    @classmethod
    def get_best_variant(cls, days_back=14):
        """Get the best performing variant key."""
        performance = cls.get_variant_performance(days_back=days_back)
        return performance[0]["variant"] if performance else "A"

