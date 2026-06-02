# vehicle_ads/views.py
"""
API Views for the Vehicle Advertisement Generator.
"""

from django.conf import settings
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import OpenApiExample, extend_schema
from rest_framework import generics, serializers, status
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import VehicleAd, VehicleAdStatus
from .permissions import GenerateAdPermission, IsOwnerOrReadOnly
from .serializers import (
    GenerateAdInputSerializer,
    PublishResponseSerializer,
    VehicleAdListSerializer,
    VehicleAdSerializer,
)
from .services.facebook_publisher import FacebookPublisherError, publish_ad_to_facebook
from .utils.logging import get_logger
from .utils.validators import validate_vehicle_text

logger = get_logger(__name__)


class AIGenerationReportView(APIView):
    permission_classes = [IsOwnerOrReadOnly]

    def get(self, request, *args, **kwargs):
        from common.ai_generation_report import build_ai_generation_report

        try:
            limit = min(int(request.GET.get("limit", 200)), 1000)
        except (TypeError, ValueError):
            limit = 200
        return Response(build_ai_generation_report(limit=limit))


class GenerateAdView(APIView):
    permission_classes = [GenerateAdPermission]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "generate_ad"

    @extend_schema(
        request=GenerateAdInputSerializer,
        responses={201: VehicleAdSerializer},
        summary="Generate a vehicle advertisement using AI",
        examples=[
            OpenApiExample(
                "Example Request",
                value={"vehicle_text": "Toyota Prius S Safety Plus 2021, 1.8L Hybrid"},
                request_only=True,
            )
        ],
    )
    def post(self, request, *args, **kwargs):
        serializer = GenerateAdInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            vehicle_text = validate_vehicle_text(serializer.validated_data["vehicle_text"])
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        image = request.FILES.get("image")
        audio = request.FILES.get("audio")
        vehicle_text = serializer.validated_data.get("vehicle_text", "")

        input_type = "text"

        if image:
            input_type = "image"
        elif audio:
            input_type = "audio"

        ad = VehicleAd.objects.create(
            raw_vehicle_text=vehicle_text,
            image=image,
            audio=audio,
            input_type=input_type,
            created_by=request.user if request.user.is_authenticated else None,
        )
        logger.info("Created VehicleAd #%s", ad.pk)

        try:
            if getattr(settings, "USE_CELERY", False):
                from .tasks import generate_ad_async

                generate_ad_async.delay(ad.pk)
                ad.refresh_from_db()
                return Response(VehicleAdSerializer(ad).data, status=status.HTTP_202_ACCEPTED)

            from .services.ad_generator import generate_ad

            generate_ad(ad)
            ad.refresh_from_db()
            return Response(VehicleAdSerializer(ad).data, status=status.HTTP_201_CREATED)

        except Exception as exc:
            logger.exception("Generation error for ad #%s", ad.pk)
            ad.refresh_from_db()
            return Response(
                {
                    "detail": "Ad generation failed.",
                    "error": str(exc),
                    "ad": VehicleAdSerializer(ad).data,
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class VehicleAdListView(generics.ListAPIView):
    serializer_class = VehicleAdListSerializer
    permission_classes = [IsOwnerOrReadOnly]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ["status"]
    search_fields = ["model", "grade", "year", "color", "vehicle_code"]
    ordering_fields = ["created_at", "updated_at", "year", "price"]
    ordering = ["-created_at"]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return VehicleAd.objects.none()
        if user.is_staff:
            return VehicleAd.objects.all()
        return VehicleAd.objects.filter(created_by=user)


class VehicleAdDetailView(generics.RetrieveAPIView):
    serializer_class = VehicleAdSerializer
    permission_classes = [IsOwnerOrReadOnly]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return VehicleAd.objects.none()
        if user.is_staff:
            return VehicleAd.objects.all()
        return VehicleAd.objects.filter(created_by=user)


class PublishAdView(APIView):
    permission_classes = [IsOwnerOrReadOnly]

    @extend_schema(
        request=serializers.Serializer,  # Basic serializer to allow image_url
        responses={200: PublishResponseSerializer},
        summary="Publish a generated vehicle ad to Facebook",
        description="Publishes the generated content to a Facebook Page. Optionally accepts an `image_url` in the request body.",
        examples=[
            OpenApiExample(
                "With Image",
                value={"image_url": "https://example.com/car.jpg"},
                request_only=True,
            )
        ],
    )
    def post(self, request, pk, *args, **kwargs):
        try:
            ad = VehicleAd.objects.get(pk=pk)
        except VehicleAd.DoesNotExist:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)

        self.check_object_permissions(request, ad)

        if ad.status != VehicleAdStatus.GENERATED:
            return Response(
                {
                    "detail": (
                        f"Ad must be in 'generated' state to publish. "
                        f"Current state: {ad.status}"
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        image_url = request.data.get("image_url", "")

        try:
            fb_post_id = publish_ad_to_facebook(ad, image_url=image_url)
            ad.mark_published(fb_post_id)

            return Response(
                {
                    "success": True,
                    "facebook_post_id": fb_post_id,
                    "message": "Ad published to Facebook successfully.",
                    "ad_id": ad.pk,
                },
                status=status.HTTP_200_OK,
            )

        except FacebookPublisherError as exc:
            logger.error("Facebook publish failed for ad #%d: %s", ad.pk, exc)
            return Response(
                {
                    "success": False,
                    "facebook_post_id": "",
                    "message": str(exc),
                    "ad_id": ad.pk,
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        except Exception:
            logger.exception("Unexpected publish error for ad #%d", ad.pk)
            return Response(
                {
                    "success": False,
                    "facebook_post_id": "",
                    "message": "Unexpected error during publish.",
                    "ad_id": ad.pk,
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class RegenerateAdView(APIView):
    permission_classes = [IsOwnerOrReadOnly]

    @extend_schema(
        responses={200: VehicleAdSerializer},
        summary="Regenerate a vehicle advertisement",
        description="Re-runs the AI generation pipeline for an existing ad to get fresh copy.",
    )
    def post(self, request, pk, *args, **kwargs):
        try:
            ad = VehicleAd.objects.get(pk=pk)
        except VehicleAd.DoesNotExist:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)

        self.check_object_permissions(request, ad)

        if ad.status == VehicleAdStatus.PUBLISHED:
            return Response(
                {"detail": "Cannot regenerate an already-published ad."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            from .services.ad_generator import generate_ad

            generate_ad(ad)
            ad.refresh_from_db()
            return Response(VehicleAdSerializer(ad).data, status=status.HTTP_200_OK)

        except Exception as exc:
            logger.exception("Regeneration error for ad #%s", ad.pk)
            ad.refresh_from_db()
            return Response(
                {"detail": "Regeneration failed.", "error": str(exc)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
        
