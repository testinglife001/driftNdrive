# 👉 automobile/views.py
import asyncio
import requests

from django.conf import settings
from django.http import HttpResponse
from django.core.cache import cache
from django.shortcuts import get_object_or_404

from rest_framework.decorators import api_view, permission_classes
from rest_framework.decorators import throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status as http_status
from rest_framework.decorators import parser_classes
from rest_framework.parsers import JSONParser

from .models import Automobile
from .serializers import (
    VehicleSerializer,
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

try:
    from .tasks_groups import post_to_all_groups_task
except Exception:
    post_to_all_groups_task = _NoopTask()

from .serializers_copy import GroupCopySerializer
from .services.group_profiles import get_groups_for_account
from .services.marketplace_queue import MarketplaceQueue
from .automation_service import AutomobileAutomationService
from .models_marketplace import MarketplaceListing, MarketplaceListingStatus





@api_view(["GET"])
def ai_generations_report(request):
    from common.ai_generation_report import build_ai_generation_report

    try:
        limit = min(int(request.GET.get("limit", 200)), 1000)
    except (TypeError, ValueError):
        limit = 200
    return Response(build_ai_generation_report(limit=limit))


@api_view(["POST"])
def full_automation(request, pk):
    full_auto_pipeline.delay(pk)
    return Response({"status": "Full automation started"})


@api_view(["GET"])
def automobile_list(request):
    autos = Automobile.objects.all().order_by("-created_at")
    return Response(VehicleSerializer(autos, many=True).data)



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

@api_view(["POST"])
def create_automobile(request):
    serializer = VehicleSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()

    return Response(serializer.data)


@api_view(["GET", "PUT", "PATCH", "DELETE"])
@throttle_classes([])
def automobile_detail(request, pk):
    auto = get_object_or_404(Automobile, pk=pk)

    if request.method == "GET":
        return Response(VehicleSerializer(auto).data)

    if request.method in ("PUT", "PATCH"):
        partial = request.method == "PATCH"
        serializer = VehicleSerializer(auto, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    auto.delete()
    return Response({"status": "deleted"}, status=http_status.HTTP_204_NO_CONTENT)


@api_view(["POST"])
@parser_classes([JSONParser])
def run_automation(request, pk):
    action = (request.data.get("action") or "").strip()
    target_url = (request.data.get("url") or request.data.get("target_url") or "").strip()
    group_url = (request.data.get("group") or request.data.get("group_url") or "").strip()
    config_kwargs = {
        "headless": request.data.get("headless"),
        "debug": request.data.get("debug"),
        "reuse_session": request.data.get("reuse_session"),
        "slow_mo_ms": request.data.get("delay"),
    }

    if action == "fill_form":
        if not target_url:
            return Response({"status": "error", "message": "Missing url"}, status=400)

        async def _run():
            from .extension import BrowserAutomationConfig

            config = BrowserAutomationConfig.from_options(**config_kwargs)
            return await AutomobileAutomationService(config=config).fill_form(pk, target_url)

        return Response(asyncio.run(_run()))

    if action == "facebook_post":
        if not group_url:
            return Response({"status": "error", "message": "Missing group_url"}, status=400)

        async def _run_fb():
            from .extension import BrowserAutomationConfig

            config = BrowserAutomationConfig.from_options(**config_kwargs)
            return await AutomobileAutomationService(config=config).facebook_post(pk, group_url)

        return Response(asyncio.run(_run_fb()))

    return Response({"status": "error", "message": "action must be fill_form or facebook_post"}, status=400)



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
@throttle_classes([])
def marketplace_blast_data(request, pk):
    """
    Returns vehicle data formatted for Marketplace listing automation.
    Consumed by extension or Playwright bot.
    """
    import uuid

    auto = get_object_or_404(Automobile, pk=pk)

    try:
        content = auto.active_content or auto.contents.last()
        image_urls = auto.ordered_image_urls()
        price_value = None
        if auto.price not in (None, ""):
            try:
                price_value = float(auto.price)
            except Exception:
                price_value = str(auto.price)

        marketplace_copy = getattr(content, "marketplace_copy", "") if content else auto.description
        marketplace_title = getattr(content, "marketplace_title", "") if content else ""
        if not marketplace_title:
            parts = [str(auto.year or "").strip(), str(auto.make or "").strip(), str(auto.model or "").strip()]
            marketplace_title = " ".join(part for part in parts if part).strip() or auto.title or ""

        data = {
            "automobile_id": auto.id,
            "title": auto.title or auto.display_name or "",
            "description": auto.description or "",
            "caption": marketplace_copy or auto.description or auto.title or "",
            "caption_preview": marketplace_copy or auto.description or auto.title or "",
            "caption_source": "marketplace_copy" if marketplace_copy else ("description" if auto.description else "title"),
            "marketplace_copy": marketplace_copy or auto.description or "",
            "marketplace_title": marketplace_title,
            "price": price_value,
            "currency": "BDT",
            "year": auto.year,
            "make": auto.make or "",
            "model": auto.model or "",
            "mileage": auto.mileage or "",
            "fuel_type": auto.fuel_type or "",
            "transmission": auto.transmission or "",
            "color": "",
            "condition": auto.condition or "Used - Good",
            "location": auto.location or "",
            "primary_image_url": auto.primary_photo_url or "",
            "image_urls": image_urls,
            "modifications": [],
            "groups": [],
            "api_endpoint": getattr(settings, "SITE_BASE_URL", "http://127.0.0.1:8000"),
            "session_id": f"mp-{auto.id}-{uuid.uuid4().hex[:8]}",
            "create_url": "https://www.facebook.com/marketplace/create/vehicle/",
        }
        cache_key = f"automobile:marketplace_blast:{auto.id}"
        cache.set(cache_key, data, timeout=60 * 60)
        return Response(data)
    except Exception as exc:
        return Response(
            {
                "status": "error",
                "message": f"Failed to build marketplace blast data: {exc}",
                "automobile_id": pk,
            },
            status=500,
        )


@api_view(["GET"])
@throttle_classes([])
def cached_marketplace_blast_data(request, pk):
    auto = get_object_or_404(Automobile, pk=pk)
    cache_key = f"automobile:marketplace_blast:{auto.id}"
    cached = cache.get(cache_key)
    if cached:
        return Response(cached)
    content = auto.active_content or auto.contents.last()
    serializer_data = MarketplaceBlastDataSerializer({
        "automobile_id": auto.id,
        "title": auto.title or auto.display_name or "",
        "description": auto.description or "",
        "caption_preview": getattr(content, "marketplace_copy", "") if content else auto.description or auto.title or "",
        "caption_source": "marketplace_copy" if (content and getattr(content, "marketplace_copy", "")) else ("description" if auto.description else "title"),
        "marketplace_copy": getattr(content, "marketplace_copy", "") if content else auto.description or "",
        "marketplace_title": getattr(content, "marketplace_title", "") if content else "",
        "price": auto.price,
        "currency": "BDT",
        "year": auto.year,
        "make": auto.make or "",
        "model": auto.model or "",
        "mileage": auto.mileage or "",
        "fuel_type": auto.fuel_type or "",
        "transmission": auto.transmission or "",
        "color": "",
        "condition": auto.condition or "Used - Good",
        "location": auto.location or "",
        "primary_image_url": auto.primary_photo_url or "",
        "image_urls": auto.ordered_image_urls(),
        "modifications": [],
        "groups": [],
        "api_endpoint": getattr(settings, "SITE_BASE_URL", "http://127.0.0.1:8000"),
        "session_id": f"mp-cache-{auto.id}",
        "create_url": "https://www.facebook.com/marketplace/create/vehicle/",
    }).data
    cache.set(cache_key, serializer_data, timeout=60 * 60)
    return Response(serializer_data)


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

