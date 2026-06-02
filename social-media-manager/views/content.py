# social_media_manager/views/content.py

from rest_framework import viewsets, filters
from rest_framework.permissions import IsAuthenticated
from social_media_manager.models.content import SocialPost, PostMedia, PostTemplate
from social_media_manager.serializers.content import SocialPostSerializer, PostMediaSerializer, PostTemplateSerializer

class SocialPostViewSet(viewsets.ModelViewSet):
    queryset = SocialPost.objects.prefetch_related('tags','hashtags','media').all()
    serializer_class = SocialPostSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title', 'content']
    ordering_fields = ['created_at', 'scheduled_time']

class PostMediaViewSet(viewsets.ModelViewSet):
    queryset = PostMedia.objects.all()
    serializer_class = PostMediaSerializer
    permission_classes = [IsAuthenticated]

class PostTemplateViewSet(viewsets.ModelViewSet):
    queryset = PostTemplate.objects.all()
    serializer_class = PostTemplateSerializer
    permission_classes = [IsAuthenticated]