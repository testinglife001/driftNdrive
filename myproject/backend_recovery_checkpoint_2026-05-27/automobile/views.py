# 👉 automobile/views.py
import requests

from django.http import HttpResponse
from django.shortcuts import get_object_or_404

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status as http_status

from .models import Automobile
from .serializers import (
    AutomobileSerializer,
    AutomobileContentSerializer,
    MarketplaceBlastDataSerializer,
    MarketplaceListingCallbackSerializer,
)
class _NoopTask:
    def delay(self, *args, **kwargs):
        return None


try:
    from .tasks import (
        generate_content_task,
        regenerate_content_task,
        generate_video_task,
        publish_content_task,
        generate_slideshow_task,
        full_auto_pipeline,
        create_marketplace_listing_task,
        publish_story_task,
        publish_reel_task,
    )
except Exception:
    generate_content_task = _NoopTask()
    regenerate_content_task = _NoopTask()
    generate_video_task = _NoopTask()
    publish_content_task = _NoopTask()
    generate_slideshow_task = _NoopTask()
    full_auto_pipeline = _NoopTask()
    create_marketplace_listing_task = _NoopTask()
    publish_story_task = _NoopTask()
    publish_reel_task = _NoopTask()
from .tasks_groups import post_to_all_groups_task
from .serializers_copy import GroupCopySerializer
from .services.group_profiles import get_groups_for_account
from .services.marketplace_queue import MarketplaceQueue
from .models_marketplace import MarketplaceListing, MarketplaceListingStatus





@api_view(["POST"])
def full_automation(request, pk):
    full_auto_pipeline.delay(pk)
    return Response({"status": "Full automation started"})


@api_view(["GET"])
def automobile_list(request):
    autos = Automobile.objects.all().order_by("-created_at")

    data = []

    for auto in autos:
        content = auto.active_content or auto.contents.last()

        data.append({
            "id": auto.id,
            "title": auto.title,
            "video": auto.video.url if auto.video else None,
            "status": auto.status,
            "front_view_image_url": auto.front_view_image_url,
            "rear_view_image_url": auto.rear_view_image_url,
            "interior_view_image_url": auto.interior_view_image_url,
            "exterior_view_image_url": auto.exterior_view_image_url,
            "image_urls": auto.ordered_image_urls(),

            "content": {
                "fb_post": content.fb_post if content else "",
                "content_post": content.content_post if content else "",
                "reel_caption": content.reel_caption if content else "",
                "story_caption": content.story_caption if content else "",
                "short_video_script": content.short_video_script if content else "",
                "hashtags": content.hashtags if content else [],
                "yt_url": content.yt_video_url if content else "",
            } if content else None
        })

    return Response(data)



@api_view(["GET"])
def task_status(request, auto_id):
    auto = get_object_or_404(Automobile, pk=auto_id)
    content = auto.active_content or auto.contents.last()
    return Response({
        "status": auto.status,
        "fb_done": bool(content.fb_post_id) if content else False,
        "ig_done": bool(content.ig_post_id) if content else False,
        "yt_done": bool(content.yt_video_id) if content else False,
    })



'''
# LIST + CREATE
@api_view(["GET", "POST"])
def automobile_list(request):
    if request.method == "GET":
        data = AutomobileSerializer(Automobile.objects.all(), many=True).data
        return Response(data)

    serializer = AutomobileSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)
'''


@api_view(["POST"])
def create_automobile(request):
    serializer = AutomobileSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()

    return Response(serializer.data)


@api_view(["GET", "PUT", "PATCH", "DELETE"])
def automobile_detail(request, pk):
    auto = get_object_or_404(Automobile, pk=pk)

    if request.method == "GET":
        return Response(AutomobileSerializer(auto).data)

    if request.method in ("PUT", "PATCH"):
        partial = request.method == "PATCH"
        serializer = AutomobileSerializer(auto, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    auto.delete()
    return Response({"status": "deleted"}, status=http_status.HTTP_204_NO_CONTENT)



@api_view(["POST"])
def generate_content(request, pk):
    generate_content_task.delay(pk)
    return Response({"status": "AI generation started"})


@api_view(["POST"])
def generate_video(request, pk):
    generate_video_task.delay(pk)
    return Response({"status": "video generation started"})


'''
@api_view(["POST"])
def publish_all(request, pk):
    publish_all_task.delay(pk)
    return Response({"status": "Publishing everywhere"})
'''


@api_view(["POST"])
def publish_content(request, pk):
    from .tasks import publish_content_task
    publish_content_task.delay(pk)
    return Response({"status": "Publishing content"})


@api_view(["POST"])
def publish_story(request, pk):
    publish_story_task.delay(pk)
    return Response({"status": "Publishing story"})


@api_view(["POST"])
def publish_reel(request, pk):
    publish_reel_task.delay(pk)
    return Response({"status": "Publishing reel"})



@api_view(["GET"])
def group_copy_package(request, pk):
    auto = get_object_or_404(Automobile, pk=pk)
    data = GroupCopySerializer(auto).data
    return Response(data)



@api_view(["GET"])
def group_package(request, pk):
    auto = get_object_or_404(Automobile, pk=pk)
    data = GroupCopySerializer(auto).data
    return Response(data)



@api_view(["POST"])
def generate_slideshow(request, pk):
    generate_slideshow_task.delay(pk)
    return Response({"status": "slideshow generating"})


@api_view(["POST"])
def automate_group_posting(request, pk):
    task = post_to_all_groups_task.delay(pk)
    return Response({"status": "queued", "task_id": str(task.id)})




@api_view(["GET"])
def groups_by_account(request, acc):
    return Response({"groups": get_groups_for_account(acc)})



@api_view(["GET"])
def latest_content(request, pk):
    auto = get_object_or_404(Automobile, pk=pk)
    content = auto.contents.last()

    if not content:
        return Response({"error": "No content"}, status=404)

    data = AutomobileContentSerializer(content).data
    return Response(data)


@api_view(["GET"])
def latest_content_ordered(request, pk):
    auto = get_object_or_404(Automobile, pk=pk)
    content = auto.contents.order_by("-created_at").first()

    if not content:
        return Response({"error": "No content"}, status=404)

    data = AutomobileContentSerializer(content).data
    return Response(data)

@api_view(["GET"])
def automobile_contents(request, pk):
    auto = get_object_or_404(Automobile, pk=pk)

    contents = auto.contents.all().order_by("-created_at")

    return Response(
        AutomobileContentSerializer(contents, many=True).data
    )


@api_view(["POST"])
def regenerate_content(request, pk):
    regenerate_content_task.delay(pk)
    return Response({"status": "content regenerated"})


# ═══════════════════════════════════════════════════════════════
# 🛒 MARKETPLACE LISTING ENDPOINTS
# ═══════════════════════════════════════════════════════════════

@api_view(["GET"])
def marketplace_blast_data(request, pk):
    """
    Returns vehicle data formatted for Marketplace listing automation.
    Consumed by extension or Playwright bot.
    """
    auto = get_object_or_404(Automobile, pk=pk)

    serializer = MarketplaceBlastDataSerializer(auto)
    data = serializer.data

    # Generate session ID for tracking
    import uuid
    data["session_id"] = f"mp-{auto.id}-{uuid.uuid4().hex[:8]}"
    data["create_url"] = "https://www.facebook.com/marketplace/create/vehicle/"

    return Response(data)


@api_view(["POST"])
def marketplace_listing_callback(request):
    """
    Receives callback from extension/bot after Marketplace listing attempt.
    """
    serializer = MarketplaceListingCallbackSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    data = serializer.validated_data
    auto = get_object_or_404(Automobile, pk=data["automobile_id"])

    status = data["status"]

    if status == "published":
        auto.marketplace_listing_id = data.get("listing_id", "")
        auto.marketplace_listing_url = data.get("listing_url", "")
        auto.marketplace_status = "published"
        auto.marketplace_last_error = ""
        from django.utils import timezone
        auto.marketplace_published_at = timezone.now()
        auto.save()

        # Update MarketplaceListing record if exists
        listing = MarketplaceListing.objects.filter(
            automobile=auto,
            status__in=[
                MarketplaceListingStatus.PROCESSING,
                MarketplaceListingStatus.PENDING_REVIEW,
            ]
        ).first()
        if listing:
            listing.mark_published(
                data.get("listing_id", ""),
                data.get("listing_url", "")
            )

        return Response({"status": "Listing recorded as published"})

    elif status == "failed":
        auto.marketplace_status = "failed"
        auto.marketplace_last_error = data.get("error_message", "Unknown error")
        auto.save()

        listing = MarketplaceListing.objects.filter(
            automobile=auto,
            status=MarketplaceListingStatus.PROCESSING
        ).first()
        if listing:
            listing.mark_failed(data.get("error_message", "Unknown error"))

        return Response({"status": "Listing recorded as failed"})

    elif status == "pending_review":
        auto.marketplace_status = "processing"
        auto.save()

        listing = MarketplaceListing.objects.filter(
            automobile=auto,
            status=MarketplaceListingStatus.PROCESSING
        ).first()
        if listing:
            listing.mark_pending_review()

        return Response({"status": "Listing pending human review"})

    return Response({"status": "Unknown status"}, status=400)


@api_view(["POST"])
def enqueue_marketplace_listing(request, pk):
    """
    Enqueue an automobile for Marketplace listing.
    """
    auto = get_object_or_404(Automobile, pk=pk)

    listing = MarketplaceQueue.enqueue(automobile=auto)

    return Response({
        "status": "Enqueued",
        "listing_id": listing.id,
        "platform": listing.platform,
        "scheduled_for": listing.scheduled_for,
    })


@api_view(["POST"])
def start_marketplace_listing(request, pk):
    """
    Trigger immediate Marketplace listing (via Celery).
    """
    auto = get_object_or_404(Automobile, pk=pk)

    # Create or get listing record
    listing = MarketplaceQueue.enqueue(automobile=auto)
    listing.mark_processing()

    # Trigger Celery task
    create_marketplace_listing_task.delay(listing.id)

    return Response({
        "status": "Marketplace listing started",
        "listing_id": listing.id,
        "automobile_id": auto.id,
    })


@api_view(["GET"])
def marketplace_queue_status(request):
    """
    Get Marketplace queue statistics.
    """
    stats = MarketplaceQueue.get_stats()
    pending = MarketplaceQueue.get_next_pending(limit=10)

    return Response({
        "stats": stats,
        "pending": [
            {
                "id": p.id,
                "automobile_id": p.automobile.id,
                "title": p.title,
                "status": p.status,
                "scheduled_for": p.scheduled_for,
                "retry_count": p.retry_count,
            }
            for p in pending
        ]
    })




@api_view(["GET"])
@permission_classes([AllowAny])
def proxy_image(request):
    """
    Proxy Cloudinary images for the Chrome extension.
    Extension fetches from localhost (no CORS), Django fetches from Cloudinary.
    
    GET /api/automobile/proxy-image/?url=https://res.cloudinary.com/...
    """
    url = request.GET.get("url", "")
    if not url or "cloudinary.com" not in url:
        return HttpResponse(status=400)
    
    try:
        r = requests.get(url, timeout=15, stream=True)
        response = HttpResponse(
            r.content,
            content_type=r.headers.get("Content-Type", "image/jpeg")
        )
        response["Access-Control-Allow-Origin"] = "*"
        response["Cache-Control"] = "public, max-age=3600"
        return response
    except Exception as e:
        return HttpResponse(status=502)

