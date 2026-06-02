"""
API Views for FB Group Post Automation in the cars app.
"""
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.db.models import Sum, Count, Q, F
from datetime import timedelta

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, IsAdminUser, AllowAny
from rest_framework.response import Response
from rest_framework import status, generics

from .models import Car
from .models_groups import (
    FbGroup, CarGroupPost, FbAccount,
    GroupEngagementLog, GroupComplianceLog,
    PostStatus, GroupHealthStatus,
)
from .services.group_draft_service import DraftQueueBuilder, DraftAssistantAPI
from .services.group_scheduler import GroupScheduler, ABTestTracker
from .services.group_health_monitor import GroupHealthMonitor
from .services.account_manager import AccountManager


# ============================
# DRAFT ASSISTANT API (Extension)
# ============================

@api_view(["GET"])
@permission_classes([AllowAny])
def next_draft_api(request):
    """
    Extension fetches the next scheduled draft.
    Respects rate limits, warm-up requirements, and health status.
    """
    draft, error = DraftAssistantAPI.get_next_draft(for_bot=False)

    if error:
        return Response({"error": error}, status=status.HTTP_429_TOO_MANY_REQUESTS)

    if not draft:
        return Response({"message": "No drafts available"}, status=status.HTTP_204_NO_CONTENT)

    return Response({
        "draft_id": draft.id,
        "car_id": draft.car.id,
        "car_title": draft.car.title,
        "group_id": draft.group.id,
        "group_name": draft.group.name,
        "group_url": draft.group.url,
        "caption": draft.caption_variation,
        "image_urls": draft.image_urls,
        "variation_key": draft.variation_key,
        "status": draft.status,
        "warmup_required": draft.group.needs_warmup(),
        "scheduled_at": draft.scheduled_at,
    })


@api_view(["POST"])
@permission_classes([AllowAny])
def report_draft_api(request, draft_id):
    """
    Extension reports back the result of a draft.
    result: posted | skipped | failed | rate_limited
    """
    result = request.data.get("result")
    post_url = request.data.get("post_url", "")
    error = request.data.get("error", "")
    fb_post_id = request.data.get("fb_post_id", "")

    if result not in ["posted", "skipped", "failed", "rate_limited"]:
        return Response(
            {"error": "Invalid result. Must be: posted, skipped, failed, rate_limited"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    success, msg = DraftAssistantAPI.report_back(draft_id, result, post_url, error, fb_post_id)

    if not success:
        return Response({"error": msg}, status=status.HTTP_404_NOT_FOUND)

    return Response({"success": True, "message": msg})


@api_view(["GET"])
@permission_classes([AllowAny])
def manual_copy_api(request, draft_id):
    """
    Manual fallback: return plain text + image links for copy-paste posting.
    """
    data = DraftAssistantAPI.get_manual_copy(draft_id)

    if not data:
        return Response({"error": "Draft not found"}, status=status.HTTP_404_NOT_FOUND)

    return Response(data)


@api_view(["POST"])
@permission_classes([AllowAny])
def rate_limit_detected_api(request):
    """
    Extension signals that a rate limit page was detected.
    Triggers 24h global pause.
    """
    group_id = request.data.get("group_id")
    details = request.data.get("details", {})

    group = None
    if group_id:
        try:
            group = FbGroup.objects.get(pk=group_id)
        except FbGroup.DoesNotExist:
            pass

    GroupComplianceLog.objects.create(
        group=group,
        event_type="rate_limit_detected",
        details=details,
        ip_address=request.META.get("REMOTE_ADDR"),
        user_agent=request.META.get("HTTP_USER_AGENT", ""),
    )

    return Response({
        "success": True,
        "message": "Rate limit recorded. Posting paused for 24h.",
        "resume_after": (timezone.now() + timedelta(hours=24)).isoformat(),
    })


@api_view(["POST"])
@permission_classes([AllowAny])
def record_engagement_api(request, group_id):
    """
    Extension reports a manual warm-up engagement (like/comment).
    """
    engagement_type = request.data.get("engagement_type")
    post_url = request.data.get("post_url", "")

    if engagement_type not in ["like", "comment", "share"]:
        return Response(
            {"error": "Invalid engagement_type. Must be: like, comment, share"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    success, msg = DraftAssistantAPI.record_engagement(group_id, engagement_type, post_url)

    if not success:
        return Response({"error": msg}, status=status.HTTP_404_NOT_FOUND)

    return Response({"success": True, "message": msg})


# ============================
# GROUP MANAGEMENT
# ============================

@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def group_list_api(request):
    """List all groups or create a new group."""
    if request.method == "GET":
        groups = FbGroup.objects.all()
        data = [
            {
                "id": g.id,
                "url": g.url,
                "name": g.name,
                "group_id": g.group_id,
                "category": g.category,
                "is_active": g.is_active,
                "health_status": g.health_status,
                "health_score": g.health_score,
                "total_posts": g.total_posts,
                "total_clicks": g.total_clicks,
                "avg_clicks_per_post": g.avg_clicks_per_post,
                "needs_warmup": g.needs_warmup(),
                "created_at": g.created_at,
            }
            for g in groups
        ]
        return Response(data)

    # POST
    url = request.data.get("url")
    name = request.data.get("name", "")
    group_id = request.data.get("group_id", "")
    category = request.data.get("category", "general")

    if not url:
        return Response({"error": "URL is required"}, status=status.HTTP_400_BAD_REQUEST)

    group, created = FbGroup.objects.get_or_create(
        url=url,
        defaults={"name": name, "group_id": group_id, "category": category},
    )

    return Response({
        "id": group.id,
        "url": group.url,
        "name": group.name,
        "created": created,
    }, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


@api_view(["GET", "PUT", "DELETE"])
@permission_classes([IsAuthenticated])
def group_detail_api(request, group_id):
    """Get, update, or delete a group."""
    group = get_object_or_404(FbGroup, pk=group_id)

    if request.method == "GET":
        return Response({
            "id": group.id,
            "url": group.url,
            "name": group.name,
            "group_id": group.group_id,
            "category": group.category,
            "is_active": group.is_active,
            "health_status": group.health_status,
            "health_score": group.health_score,
            "total_posts": group.total_posts,
            "total_clicks": group.total_clicks,
            "avg_clicks_per_post": group.avg_clicks_per_post,
            "best_posting_hour": group.best_posting_hour,
            "warmup_engagements_required": group.warmup_engagements_required,
            "warmup_engagements_done": group.warmup_engagements_done,
            "last_post_at": group.last_post_at,
            "last_user_engagement_at": group.last_user_engagement_at,
        })

    if request.method == "PUT":
        group.name = request.data.get("name", group.name)
        group.group_id = request.data.get("group_id", group.group_id)
        group.category = request.data.get("category", group.category)
        group.is_active = request.data.get("is_active", group.is_active)
        group.warmup_engagements_required = request.data.get(
            "warmup_engagements_required", group.warmup_engagements_required
        )
        group.save()
        return Response({"id": group.id, "updated": True})

    group.delete()
    return Response({"deleted": True})


# ============================
# QUEUE BUILDING
# ============================

@api_view(["POST"])
@permission_classes([IsAdminUser])
def build_queue_api(request, car_id):
    """
    Build daily posting queue for a car.
    Creates CarGroupPost records with unique caption variations.
    """
    car = get_object_or_404(Car, pk=car_id)

    if not car.generated_post:
        return Response(
            {"error": "Car must have AI-generated content first"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    max_groups = request.data.get("max_groups", 8)
    post_ids = DraftQueueBuilder.build_daily_queue(car, max_groups=max_groups)

    return Response({
        "car_id": car.id,
        "car_title": car.title,
        "drafts_created": len(post_ids),
        "draft_ids": post_ids,
        "message": f"Created {len(post_ids)} scheduled drafts",
    })


@api_view(["POST"])
@permission_classes([IsAdminUser])
def build_optimal_queue_api(request, car_id):
    """
    Build optimal queue using AI scheduler (best times + top groups).
    """
    car = get_object_or_404(Car, pk=car_id)

    if not car.generated_post:
        return Response(
            {"error": "Car must have AI-generated content first"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    schedule = GroupScheduler.get_optimal_schedule(car, max_groups=8)

    created_posts = []
    image_urls = []
    if car.main_image:
        try:
            image_urls.append(car.main_image.url)
        except Exception:
            pass
    if car.image_url:
        image_urls.append(car.image_url)

    base_caption = car.generated_post
    hashtags = car.hashtags or []
    variations = DraftQueueBuilder.generate_variations(base_caption, hashtags, count=min(len(schedule), 3))

    for idx, slot in enumerate(schedule):
        try:
            group = FbGroup.objects.get(pk=slot["group_id"])
        except FbGroup.DoesNotExist:
            continue

        variant = variations[idx % len(variations)]
        needs_warmup = group.needs_warmup()
        initial_status = PostStatus.WARMUP_REQUIRED if needs_warmup else PostStatus.SCHEDULED

        post = CarGroupPost.objects.create(
            car=car,
            group=group,
            caption_variation=variant["caption"],
            image_urls=image_urls,
            variation_key=variant["key"],
            status=initial_status,
            scheduled_at=slot["scheduled_at"],
        )
        created_posts.append(post.id)

    return Response({
        "car_id": car.id,
        "drafts_created": len(created_posts),
        "draft_ids": created_posts,
        "schedule": [
            {
                "group_name": s["group_name"],
                "scheduled_at": s["scheduled_at"],
                "expected_performance": s["expected_performance"],
            }
            for s in schedule
        ],
    })


# ============================
# ANALYTICS
# ============================

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def group_analytics_api(request, group_id):
    """Get detailed analytics for a specific group."""
    days_back = int(request.query_params.get("days", 30))
    data = GroupHealthMonitor.get_group_analytics(group_id, days_back=days_back)

    if not data:
        return Response({"error": "Group not found"}, status=status.HTTP_404_NOT_FOUND)

    return Response(data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def overall_analytics_api(request):
    """Get overall analytics across all groups."""
    days_back = int(request.query_params.get("days", 30))
    data = GroupHealthMonitor.get_overall_analytics(days_back=days_back)
    return Response(data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def best_times_api(request):
    """Get best posting times based on historical data."""
    days_back = int(request.query_params.get("days", 30))
    best_times = GroupScheduler.get_best_posting_times(days_back=days_back)
    return Response({"best_times": best_times})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def top_groups_api(request):
    """Get top performing groups."""
    limit = int(request.query_params.get("limit", 20))
    days_back = int(request.query_params.get("days", 30))
    groups = GroupScheduler.get_top_performing_groups(limit=limit, days_back=days_back)
    return Response({"groups": groups})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def ab_test_results_api(request):
    """Get A/B test results for caption variants."""
    days_back = int(request.query_params.get("days", 14))
    results = ABTestTracker.get_variant_performance(days_back=days_back)
    return Response({"variants": results})


# ============================
# ACCOUNT MANAGEMENT
# ============================

@api_view(["GET"])
@permission_classes([IsAdminUser])
def account_list_api(request):
    """List all FB accounts with health status."""
    accounts = FbAccount.objects.all().order_by("-health_score")
    data = [
        {
            "id": acc.id,
            "name": acc.name,
            "username": acc.username,
            "status": acc.status,
            "health_score": acc.health_score,
            "total_posts": acc.total_posts,
            "total_success": acc.total_success,
            "success_rate": round((acc.total_success / max(acc.total_posts, 1)) * 100, 2),
            "last_used_at": acc.last_used_at,
            "quarantine_until": acc.quarantine_until,
            "proxy_url": acc.proxy_url,
        }
        for acc in accounts
    ]
    return Response(data)


@api_view(["POST"])
@permission_classes([IsAdminUser])
def release_accounts_api(request):
    """Manually release accounts from quarantine."""
    released = AccountManager.release_account_from_quarantine()
    return Response({"released": released})


# ============================
# HEALTH MONITORING
# ============================

@api_view(["POST"])
@permission_classes([IsAdminUser])
def run_health_check_api(request):
    """Manually trigger group health check."""
    result = GroupHealthMonitor.check_all_groups()
    return Response(result)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def compliance_logs_api(request):
    """Get compliance logs."""
    logs = GroupComplianceLog.objects.all().order_by("-created_at")[:100]
    data = [
        {
            "id": log.id,
            "event_type": log.event_type,
            "group_name": log.group.name if log.group else None,
            "account_name": log.account.name if log.account else None,
            "details": log.details,
            "created_at": log.created_at,
        }
        for log in logs
    ]
    return Response(data)


# ============================
# DRAFT MANAGEMENT
# ============================

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def draft_list_api(request):
    """List all drafts with filtering."""
    status_filter = request.query_params.get("status")
    car_id = request.query_params.get("car_id")
    group_id = request.query_params.get("group_id")

    queryset = CarGroupPost.objects.select_related("car", "group").all()

    if status_filter:
        queryset = queryset.filter(status=status_filter)
    if car_id:
        queryset = queryset.filter(car_id=car_id)
    if group_id:
        queryset = queryset.filter(group_id=group_id)

    drafts = queryset.order_by("-created_at")[:100]

    data = [
        {
            "id": d.id,
            "car_title": d.car.title,
            "group_name": d.group.name,
            "status": d.status,
            "variation_key": d.variation_key,
            "scheduled_at": d.scheduled_at,
            "posted_at": d.posted_at,
            "clicks": d.clicks,
            "likes": d.likes,
            "comments": d.comments,
            "shares": d.shares,
            "post_url": d.post_url,
            "error_message": d.error_message,
        }
        for d in drafts
    ]

    return Response(data)

