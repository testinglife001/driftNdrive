posts/views.py

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter

from .models import Post, PostVariant, ScheduledPost
from .serializers import (
    PostSerializer,
    PostVariantSerializer,
    ScheduledPostSerializer,
)

from core.pagination import StandardResultsSetPagination
from core.permissions import IsContentCreator
from .filters import PostFilter


class PostViewSet(viewsets.ModelViewSet):

    queryset = Post.objects.all().select_related(
        "campaign", "created_by"
    ).prefetch_related("variants", "media_files")

    serializer_class = PostSerializer

    permission_classes = [IsContentCreator]

    pagination_class = StandardResultsSetPagination

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_class = PostFilter

    search_fields = [
        "title",
        "caption",
    ]

    ordering_fields = [
        "created_at",
        "updated_at",
    ]

    @action(detail=True, methods=["post"])
    def publish(self, request, pk=None):

        post = self.get_object()

        # Trigger publishing pipeline
        post.status = "publishing"
        post.save()

        return Response({"status": "publishing started"})


    @action(detail=True, methods=["post"])
    def schedule(self, request, pk=None):

        post = self.get_object()
        time = request.data.get("scheduled_time")

        ScheduledPost.objects.create(
            post=post,
            scheduled_time=time
        )

        return Response({"status": "scheduled"})


    @action(detail=True, methods=["post"])
    def generate_ai_caption(self, request, pk=None):

        post = self.get_object()

        # Placeholder AI call
        caption = "AI generated caption for dealership promotion"

        post.caption = caption
        post.save()

        return Response({"caption": caption})


class PostVariantViewSet(viewsets.ModelViewSet):

    queryset = PostVariant.objects.all()

    serializer_class = PostVariantSerializer

    permission_classes = [IsContentCreator]

    pagination_class = StandardResultsSetPagination


class ScheduledPostViewSet(viewsets.ModelViewSet):

    queryset = ScheduledPost.objects.all()

    serializer_class = ScheduledPostSerializer

    permission_classes = [IsContentCreator]

    pagination_class = StandardResultsSetPagination