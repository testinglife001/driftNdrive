# backend/cars/views.py
from django.conf import settings
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from xml.etree.ElementTree import Element, SubElement, tostring
import io  # Needed for file operations

# --- Corrected Import Statement ---
from rest_framework import generics, status, filters, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticatedOrReadOnly, IsAdminUser
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.exceptions import ValidationError
from django_filters.rest_framework import DjangoFilterBackend




# --- Import Models ---
from .models import (
    Car,
    ModificationCategory,
    Modification,
    ModificationAssetTemplate,
    CarModification,
    VisualModProject,
    VisualModLayer,
    VisualModProjectSnapshot,
    VisualModProjectExport,
    CustomPreset,
    CarPart
)
from .models_groups import (
    FbGroup, CarGroupPost, FbAccount,
    GroupEngagementLog, GroupComplianceLog,
)

# --- Import Serializers ---
from .serializers import (
    CarSerializer,
    ModificationCategorySerializer,
    ModificationSerializer,
    ModificationAssetTemplateSerializer,
    CarModificationSerializer,
    VisualModProjectSerializer,
    VisualModLayerSerializer,
    VisualModProjectSnapshotSerializer,
    VisualModProjectExportSerializer,
    CustomPresetSerializer,
    CarPartSerializer
)

# Import services/helpers
from .services.helpers import build_absolute_url, get_cloudinary_url
from .throttles import GenerateAdThrottle

# --- Import Tasks ---
from .tasks import (
    generate_marketing_content_task,
    publish_to_facebook_task,
    sync_catalog_task,
)

# --- Helper Function ---
def _run_or_delay(task_func, car_id: int):
    """Helper to run task immediately or delay via Celery based on settings."""
    if getattr(settings, "USE_CELERY", False):
        task = task_func.delay(car_id)
        return {"mode": "queued", "task_id": getattr(task, "id", None)}

    try:
        task_func(car_id)
        return {"mode": "executed", "success": True}
    except Exception as e:
        return {"mode": "executed", "success": False, "error": str(e)}


# --- Generic Views ---
class CarListView(generics.ListCreateAPIView):
    """List all cars or create a new car."""
    queryset = Car.objects.all().order_by("-created_at")
    serializer_class = CarSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = [
        "brand", "model_name", "model_year", "fuel_type",
        "transmission", "publish_status", "is_sold"
    ]
    search_fields = ["title", "brand", "model_name", "chassis_number"]
    ordering_fields = ["price", "created_at", "model_year"]

    def get_queryset(self):
        queryset = super().get_queryset()
        mine = self.request.query_params.get("mine")
        if mine in ("1", "true", "True") and self.request.user.is_authenticated:
            return queryset.filter(created_by=self.request.user)
        return queryset

    def perform_create(self, serializer):
        if self.request.user.is_authenticated:
            serializer.save(created_by=self.request.user)
        else:
            serializer.save()


class CarDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve, update or delete a car instance."""
    queryset = Car.objects.all()
    serializer_class = CarSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        queryset = super().get_queryset()
        if self.request.method in ("PUT", "PATCH", "DELETE"):
            user = self.request.user
            if user.is_authenticated:
                is_admin = (
                    getattr(user, "role", "") in ("admin", "author")
                    or user.is_staff or user.is_superuser
                )
                if not is_admin:
                    return queryset.filter(created_by=user)
        return queryset


# --- API Views for Car Actions ---
@api_view(["POST"])
@permission_classes([IsAdminUser])
def generate_content_view(request, pk):
    """Trigger AI content generation for a car."""
    car = get_object_or_404(Car, pk=pk)

    throttle = GenerateAdThrottle()
    if not throttle.allow_request(request, None):
        return Response({"detail": "Rate limit exceeded"}, status=status.HTTP_429_TOO_MANY_REQUESTS)

    result = _run_or_delay(generate_marketing_content_task, car.pk)

    if result["mode"] == "queued":
        return Response(
            {"message": "AI content generation queued", "task_id": result["task_id"]},
            status=status.HTTP_202_ACCEPTED
        )

    car.refresh_from_db()
    return Response({
        "message": "AI content generated synchronously",
        "status": car.publish_status,
        "data": CarSerializer(car).data
    })


@api_view(["POST"])
@permission_classes([IsAdminUser])
def publish_car_view(request, pk):
    """Trigger Facebook publishing for a car."""
    car = get_object_or_404(Car, pk=pk)
    result = _run_or_delay(publish_to_facebook_task, car.pk)

    if result["mode"] == "queued":
        return Response(
            {"message": "Publishing queued", "task_id": result["task_id"]},
            status=status.HTTP_202_ACCEPTED
        )

    car.refresh_from_db()
    return Response({
        "message": "Published synchronously",
        "fb_post_id": car.fb_post_id,
        "status": car.publish_status
    })


@api_view(["POST"])
@permission_classes([IsAdminUser])
def sync_catalog_view(request, pk):
    """Trigger Meta Catalog sync for a car."""
    car = get_object_or_404(Car, pk=pk)
    result = _run_or_delay(sync_catalog_task, car.pk)

    if result["mode"] == "queued":
        return Response(
            {"message": "Catalog sync queued", "task_id": result["task_id"]},
            status=status.HTTP_202_ACCEPTED
        )

    car.refresh_from_db()
    return Response({
        "message": "Synced synchronously",
        "catalog_id": car.meta_catalog_item_id,
        "status": car.publish_status
    })


@api_view(["GET"])
@permission_classes([IsAuthenticatedOrReadOnly])
def automotive_feed(request):
    """Generate an XML feed for Facebook/Meta automotive catalog."""
    rss = Element("rss", version="2.0")
    channel = SubElement(rss, "channel")
    SubElement(channel, "title").text = "Dhaka Wheels Automotive Feed"
    SubElement(channel, "link").text = build_absolute_url("/")
    SubElement(channel, "description").text = "Premium cars from Dhaka Wheels"

    for car in Car.objects.filter(is_sold=False):
        item = SubElement(channel, "item")
        SubElement(item, "id").text = f"car-{car.pk}"
        SubElement(item, "title").text = f"{car.model_year} {car.brand} {car.model_name}"
        SubElement(item, "description").text = car.generated_marketplace_copy or car.title
        SubElement(item, "availability").text = "in stock"
        SubElement(item, "condition").text = "used"
        SubElement(item, "price").text = f"{car.price} {car.currency}"
        SubElement(item, "link").text = build_absolute_url(car.public_url)

        image_src = car.main_image or car.image_url
        SubElement(item, "image_link").text = get_cloudinary_url(image_src)

        SubElement(item, "make").text = car.brand
        SubElement(item, "model").text = car.model_name
        SubElement(item, "year").text = str(car.model_year)
        SubElement(item, "mileage").text = str(car.mileage)
        SubElement(item, "fuel_type").text = car.fuel_type
        SubElement(item, "transmission").text = car.transmission
        SubElement(item, "color").text = car.color
        SubElement(item, "body_style").text = "Sedan"

    xml_bytes = tostring(rss, encoding="utf-8")
    return HttpResponse(xml_bytes, content_type="application/xml")


# --- ViewSets for Modifications ---
class ModificationCategoryViewSet(viewsets.ModelViewSet):
    queryset = ModificationCategory.objects.all()
    serializer_class = ModificationCategorySerializer
    permission_classes = [IsAuthenticatedOrReadOnly]


class ModificationViewSet(viewsets.ModelViewSet):
    queryset = Modification.objects.all()
    serializer_class = ModificationSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["category", "category__slug"]
    search_fields = ["name", "description"]


class CarModificationViewSet(viewsets.ModelViewSet):
    queryset = CarModification.objects.all()
    serializer_class = CarModificationSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["car"]


class ModificationAssetTemplateViewSet(viewsets.ModelViewSet):
    queryset = ModificationAssetTemplate.objects.all()
    serializer_class = ModificationAssetTemplateSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["modification", "modification__category", "default_view", "is_active"]

    def get_queryset(self):
        qs = super().get_queryset()
        active_only = self.request.query_params.get("active")
        if active_only in ("1", "true", "True"):
            qs = qs.filter(is_active=True)
        return qs


@api_view(["GET"])
@permission_classes([IsAuthenticatedOrReadOnly])
def visual_anchor_presets(request):
    presets = {
        "side": {
            "front_wheel": {"x": 120, "y": 80, "scale": 1.0},
            "rear_wheel": {"x": -120, "y": 80, "scale": 1.0},
            "roof": {"x": 0, "y": -70, "scale": 1.0},
            "rear_bumper": {"x": -170, "y": 30, "scale": 1.0},
            "front_bumper": {"x": 170, "y": 30, "scale": 1.0},
            "door_mid": {"x": 0, "y": 10, "scale": 1.0},
        },
        "front": {
            "left_wheel": {"x": -95, "y": 85, "scale": 1.0},
            "right_wheel": {"x": 95, "y": 85, "scale": 1.0},
            "hood": {"x": 0, "y": 0, "scale": 1.0},
            "roof": {"x": 0, "y": -75, "scale": 1.0},
        },
        "rear": {
            "left_wheel": {"x": -95, "y": 85, "scale": 1.0},
            "right_wheel": {"x": 95, "y": 85, "scale": 1.0},
            "trunk": {"x": 0, "y": 15, "scale": 1.0},
            "roof": {"x": 0, "y": -75, "scale": 1.0},
        },
        "interior": {
            "dashboard": {"x": 0, "y": -40, "scale": 1.0},
            "front_seat": {"x": -60, "y": 35, "scale": 1.0},
            "rear_seat": {"x": 60, "y": 35, "scale": 1.0},
            "steering": {"x": -100, "y": 0, "scale": 1.0},
        },
    }
    return Response(presets)


class VisualModProjectViewSet(viewsets.ModelViewSet):
    queryset = VisualModProject.objects.all()
    serializer_class = VisualModProjectSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["car", "status", "view_type"]

    def get_queryset(self):
        qs = super().get_queryset()
        car_id = self.request.query_params.get("car")
        if car_id:
            qs = qs.filter(car_id=car_id)
        return qs

    def perform_create(self, serializer):
        if self.request.user.is_authenticated:
            serializer.save(created_by=self.request.user)
        else:
            serializer.save()


# --- ViewSet for Visual Modifications ---
class VisualModLayerViewSet(viewsets.ModelViewSet):
    queryset = VisualModLayer.objects.all()
    serializer_class = VisualModLayerSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["car", "asset_type"]

    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get_queryset(self):
        qs = super().get_queryset()
        car_id = self.request.query_params.get("car")
        project_id = self.request.query_params.get("project")
        if car_id:
            qs = qs.filter(car_id=car_id)
        if project_id:
            qs = qs.filter(project_id=project_id)
        return qs

    def perform_create(self, serializer):
        project = serializer.validated_data.get("project")
        car = serializer.validated_data.get("car")
        if project and car and project.car_id != car.id:
            raise ValidationError({"project": "Selected project does not belong to this car."})
        serializer.save()

    @action(detail=False, methods=["post"])
    def create_from_template(self, request):
        template_id = request.data.get("template_id")
        car_id = request.data.get("car")
        project_id = request.data.get("project")
        if not template_id:
            raise ValidationError({"template_id": "This field is required."})
        if not car_id:
            raise ValidationError({"car": "This field is required."})
        if not project_id:
            raise ValidationError({"project": "This field is required."})

        template = get_object_or_404(ModificationAssetTemplate, pk=template_id, is_active=True)
        car = get_object_or_404(Car, pk=car_id)
        project = get_object_or_404(VisualModProject, pk=project_id)
        if project.car_id != car.id:
            raise ValidationError({"project": "Selected project does not belong to this car."})

        # Optional per-request overrides
        override_x = request.data.get("x_pos")
        override_y = request.data.get("y_pos")
        override_scale = request.data.get("scale")
        override_rotation = request.data.get("rotation")
        override_z = request.data.get("z_index")
        override_visible = request.data.get("is_visible")
        override_locked = request.data.get("is_locked")
        override_color = request.data.get("color_hex")

        if template.asset_type == "color_mask":
            mapped_asset_type = "color_overlay"
        elif template.asset_type == "vector_svg":
            mapped_asset_type = "sticker"
        else:
            mapped_asset_type = "body_kit"

        asset_url = template.image_url or (template.file.url if template.file else "")

        layer = VisualModLayer.objects.create(
            car=car,
            project=project,
            asset_type=mapped_asset_type,
            asset_url=asset_url,
            x_pos=int(override_x) if override_x is not None else template.default_x,
            y_pos=int(override_y) if override_y is not None else template.default_y,
            scale=float(override_scale) if override_scale is not None else template.default_scale,
            rotation=int(override_rotation) if override_rotation is not None else template.default_rotation,
            z_index=int(override_z) if override_z is not None else template.default_z_index,
            is_visible=(str(override_visible).lower() != "false") if override_visible is not None else True,
            is_locked=(str(override_locked).lower() == "true") if override_locked is not None else False,
            color_hex=override_color or None,
        )

        return Response(
            {
                "message": "Layer created from template.",
                "template_id": template.id,
                "template_name": template.name,
                "template_asset_type": template.asset_type,
                "layer": VisualModLayerSerializer(layer, context={"request": request}).data,
            },
            status=status.HTTP_201_CREATED,
        )


class VisualModProjectSnapshotViewSet(viewsets.ModelViewSet):
    queryset = VisualModProjectSnapshot.objects.all()
    serializer_class = VisualModProjectSnapshotSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["project"]

    def perform_create(self, serializer):
        project = serializer.validated_data["project"]
        layers = project.layers.order_by("z_index", "created_at")
        layer_state = [
            {
                "id": layer.id,
                "asset_type": layer.asset_type,
                "asset_url": layer.asset_url,
                "x_pos": layer.x_pos,
                "y_pos": layer.y_pos,
                "rotation": layer.rotation,
                "scale": layer.scale,
                "z_index": layer.z_index,
                "color_hex": layer.color_hex,
                "is_visible": layer.is_visible,
                "is_locked": layer.is_locked,
            }
            for layer in layers
        ]
        kwargs = {
            "layer_state": layer_state,
            "base_color_hex": project.base_color_hex,
        }
        if self.request.user.is_authenticated:
            kwargs["created_by"] = self.request.user
        serializer.save(**kwargs)

    @action(detail=True, methods=["post"])
    def restore(self, request, pk=None):
        snapshot = self.get_object()
        project = snapshot.project
        current_count_before = project.layers.count()
        existing = list(project.layers.all())
        by_id = {layer.id: layer for layer in existing}
        seen = set()
        for item in snapshot.layer_state:
            layer_id = item.get("id")
            if layer_id and layer_id in by_id:
                layer = by_id[layer_id]
                layer.asset_type = item.get("asset_type", layer.asset_type)
                layer.asset_url = item.get("asset_url", layer.asset_url)
                layer.x_pos = item.get("x_pos", layer.x_pos)
                layer.y_pos = item.get("y_pos", layer.y_pos)
                layer.rotation = item.get("rotation", layer.rotation)
                layer.scale = item.get("scale", layer.scale)
                layer.z_index = item.get("z_index", layer.z_index)
                layer.color_hex = item.get("color_hex", layer.color_hex)
                layer.is_visible = item.get("is_visible", layer.is_visible)
                layer.is_locked = item.get("is_locked", layer.is_locked)
                layer.save()
                seen.add(layer.id)
            else:
                new_layer = VisualModLayer.objects.create(
                    car=project.car,
                    project=project,
                    asset_type=item.get("asset_type", "sticker"),
                    asset_url=item.get("asset_url", ""),
                    x_pos=item.get("x_pos", 0),
                    y_pos=item.get("y_pos", 0),
                    rotation=item.get("rotation", 0),
                    scale=item.get("scale", 1.0),
                    z_index=item.get("z_index", 0),
                    color_hex=item.get("color_hex"),
                    is_visible=item.get("is_visible", True),
                    is_locked=item.get("is_locked", False),
                )
                seen.add(new_layer.id)
        for layer in existing:
            if layer.id not in seen:
                layer.delete()
        project.base_color_hex = snapshot.base_color_hex or project.base_color_hex
        project.save(update_fields=["base_color_hex", "updated_at"])
        return Response(
            {
                "message": "Snapshot restored.",
                "summary": {
                    "before_layer_count": current_count_before,
                    "after_layer_count": project.layers.count(),
                    "snapshot_layer_count": len(snapshot.layer_state or []),
                },
            }
        )

    @action(detail=True, methods=["get"])
    def diff(self, request, pk=None):
        snapshot = self.get_object()
        project = snapshot.project
        current_layers = list(project.layers.all())
        current_by_id = {layer.id: layer for layer in current_layers}
        snap_by_id = {item.get("id"): item for item in snapshot.layer_state if item.get("id")}

        added = 0
        removed = 0
        changed = 0

        for layer in current_layers:
            if layer.id not in snap_by_id:
                removed += 1
                continue
            s = snap_by_id[layer.id]
            if (
                layer.x_pos != s.get("x_pos")
                or layer.y_pos != s.get("y_pos")
                or layer.scale != s.get("scale")
                or layer.rotation != s.get("rotation")
                or layer.z_index != s.get("z_index")
                or layer.is_visible != s.get("is_visible", True)
                or layer.is_locked != s.get("is_locked", False)
                or (layer.asset_url or "") != (s.get("asset_url") or "")
            ):
                changed += 1

        for sid in snap_by_id:
            if sid not in current_by_id:
                added += 1

        return Response(
            {
                "project_layer_count": len(current_layers),
                "snapshot_layer_count": len(snapshot.layer_state or []),
                "added": added,
                "removed": removed,
                "changed": changed,
            }
        )


class VisualModProjectExportViewSet(viewsets.ModelViewSet):
    queryset = VisualModProjectExport.objects.all()
    serializer_class = VisualModProjectExportSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["project"]
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def perform_create(self, serializer):
        kwargs = {}
        download_name = self.request.data.get("download_name")
        metadata = {}
        if download_name:
            metadata["download_name"] = str(download_name)
            kwargs["metadata"] = metadata
        if self.request.user.is_authenticated:
            kwargs["created_by"] = self.request.user
        serializer.save(**kwargs)


class CustomPresetViewSet(viewsets.ModelViewSet):
    queryset = CustomPreset.objects.all()
    serializer_class = CustomPresetSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    search_fields = ["name", "description"]

    def get_queryset(self):
        qs = super().get_queryset()
        mine = self.request.query_params.get("mine")
        if mine in ("1", "true", "True") and self.request.user.is_authenticated:
            return qs.filter(created_by=self.request.user)
        return qs

    def perform_create(self, serializer):
        if self.request.user.is_authenticated:
            serializer.save(created_by=self.request.user)
        else:
            serializer.save()





class CarPartViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = CarPart.objects.all()
    serializer_class = CarPartSerializer








