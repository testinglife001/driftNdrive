"""
Group Health Monitor for FB Group Post Automation.
Tracks group performance and auto-disables dead groups.
"""
import logging
from datetime import timedelta
from django.utils import timezone
from django.db.models import Count, Sum, Avg, F, Q

from ..models_groups import (
    FbGroup, CarGroupPost, GroupComplianceLog,
    GroupHealthStatus, PostStatus,
)

logger = logging.getLogger(__name__)


class GroupHealthMonitor:
    """Monitor and manage group health."""

    DEAD_GROUP_THRESHOLD_DAYS = 7
    WARNING_THRESHOLD_CLICKS = 1.0

    @classmethod
    def check_all_groups(cls):
        """Run health check on all active groups."""
        groups = FbGroup.objects.filter(is_active=True)
        updated = 0
        disabled = 0

        for group in groups:
            old_status = group.health_status
            cls._update_group_health(group)

            if group.health_status != old_status:
                updated += 1
                GroupComplianceLog.objects.create(
                    group=group,
                    event_type="health_changed",
                    details={
                        "old_status": old_status,
                        "new_status": group.health_status,
                        "health_score": group.health_score,
                    },
                )

            if group.health_status == GroupHealthStatus.DEAD and old_status != GroupHealthStatus.DEAD:
                disabled += 1
                GroupComplianceLog.objects.create(
                    group=group,
                    event_type="dead_group_disabled",
                    details={
                        "consecutive_zero_days": group.consecutive_zero_click_days,
                        "total_posts": group.total_posts,
                        "total_clicks": group.total_clicks,
                    },
                )

        logger.info(f"Health check complete: {updated} updated, {disabled} auto-disabled")
        return {"updated": updated, "disabled": disabled}

    @classmethod
    def _update_group_health(cls, group):
        """Update health metrics for a single group."""
        seven_days = timezone.now() - timedelta(days=7)
        thirty_days = timezone.now() - timedelta(days=30)

        # Recent posts stats
        recent_posts = CarGroupPost.objects.filter(
            group=group,
            status=PostStatus.POSTED,
            posted_at__gte=seven_days,
        )

        recent_count = recent_posts.count()
        recent_clicks = recent_posts.aggregate(Sum("clicks"))["clicks__sum"] or 0
        recent_engagement = recent_posts.aggregate(
            total=Sum(F("likes") + F("comments") * 2 + F("shares") * 3)
        )["total"] or 0

        # Update consecutive zero-click days
        if recent_count == 0:
            group.consecutive_zero_click_days += 1
        else:
            group.consecutive_zero_click_days = 0
            group.avg_clicks_per_post = recent_clicks / recent_count

        # Calculate health score
        if group.consecutive_zero_click_days >= cls.DEAD_GROUP_THRESHOLD_DAYS:
            group.health_status = GroupHealthStatus.DEAD
            group.is_active = False
            group.health_score = 0
        elif group.avg_clicks_per_post < cls.WARNING_THRESHOLD_CLICKS and recent_count >= 3:
            group.health_status = GroupHealthStatus.WARNING
            group.health_score = max(0, 100 - (group.consecutive_zero_click_days * 15))
        else:
            group.health_status = GroupHealthStatus.HEALTHY
            group.health_score = min(100, 100 - (group.consecutive_zero_click_days * 5))

        # Update best posting hour
        best_hour = cls._calculate_best_hour(group)
        if best_hour is not None:
            group.best_posting_hour = best_hour

        group.save(update_fields=[
            "health_status", "health_score", "consecutive_zero_click_days",
            "avg_clicks_per_post", "is_active", "best_posting_hour",
        ])

    @classmethod
    def _calculate_best_hour(cls, group):
        """Find the best posting hour for a group based on past performance."""
        thirty_days = timezone.now() - timedelta(days=30)
        posts = CarGroupPost.objects.filter(
            group=group,
            status=PostStatus.POSTED,
            posted_at__gte=thirty_days,
        )

        if not posts.exists():
            return None

        hourly_performance = {}
        for post in posts:
            hour = post.posted_at.hour
            if hour not in hourly_performance:
                hourly_performance[hour] = {"clicks": 0, "count": 0}
            hourly_performance[hour]["clicks"] += post.clicks
            hourly_performance[hour]["count"] += 1

        best_hour = None
        best_avg = 0
        for hour, stats in hourly_performance.items():
            avg = stats["clicks"] / stats["count"]
            if avg > best_avg:
                best_avg = avg
                best_hour = hour

        return best_hour

    @classmethod
    def get_group_analytics(cls, group_id, days_back=30):
        """Get detailed analytics for a specific group."""
        try:
            group = FbGroup.objects.get(pk=group_id)
        except FbGroup.DoesNotExist:
            return None

        since = timezone.now() - timedelta(days=days_back)
        posts = CarGroupPost.objects.filter(
            group=group,
            posted_at__gte=since,
        )

        posted_count = posts.filter(status=PostStatus.POSTED).count()
        failed_count = posts.filter(status=PostStatus.FAILED).count()
        skipped_count = posts.filter(status=PostStatus.SKIPPED).count()

        total_clicks = posts.aggregate(Sum("clicks"))["clicks__sum"] or 0
        total_likes = posts.aggregate(Sum("likes"))["likes__sum"] or 0
        total_comments = posts.aggregate(Sum("comments"))["comments__sum"] or 0
        total_shares = posts.aggregate(Sum("shares"))["shares__sum"] or 0

        return {
            "group_id": group.id,
            "group_name": group.name,
            "health_status": group.health_status,
            "health_score": group.health_score,
            "total_posts_all_time": group.total_posts,
            "total_clicks_all_time": group.total_clicks,
            "period_days": days_back,
            "posted_count": posted_count,
            "failed_count": failed_count,
            "skipped_count": skipped_count,
            "total_clicks": total_clicks,
            "total_likes": total_likes,
            "total_comments": total_comments,
            "total_shares": total_shares,
            "avg_clicks_per_post": round(total_clicks / max(posted_count, 1), 2),
            "engagement_rate": round(
                (total_likes + total_comments + total_shares) / max(posted_count, 1), 2
            ),
        }

    @classmethod
    def get_overall_analytics(cls, days_back=30):
        """Get overall analytics across all groups."""
        since = timezone.now() - timedelta(days=days_back)

        all_posts = CarGroupPost.objects.filter(posted_at__gte=since)

        total_groups = FbGroup.objects.filter(is_active=True).count()
        total_dead = FbGroup.objects.filter(health_status=GroupHealthStatus.DEAD).count()
        total_warning = FbGroup.objects.filter(health_status=GroupHealthStatus.WARNING).count()

        posted = all_posts.filter(status=PostStatus.POSTED)

        return {
            "total_active_groups": total_groups,
            "total_dead_groups": total_dead,
            "total_warning_groups": total_warning,
            "total_posts_period": posted.count(),
            "total_clicks_period": posted.aggregate(Sum("clicks"))["clicks__sum"] or 0,
            "total_likes_period": posted.aggregate(Sum("likes"))["likes__sum"] or 0,
            "total_comments_period": posted.aggregate(Sum("comments"))["comments__sum"] or 0,
            "avg_clicks_per_post": round(
                (posted.aggregate(Sum("clicks"))["clicks__sum"] or 0) / max(posted.count(), 1), 2
            ),
            "success_rate": round(
                posted.count() / max(all_posts.count(), 1) * 100, 2
            ),
        }

