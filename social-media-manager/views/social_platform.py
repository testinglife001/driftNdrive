# social_media_manager/views/social_platform.py

from rest_framework import viewsets, filters
from rest_framework.permissions import IsAuthenticated
from social_media_manager.models.social_platform import SocialPlatform, SocialAccount
from social_media_manager.serializers.social_platform import SocialPlatformSerializer, SocialAccountSerializer

class SocialPlatformViewSet(viewsets.ModelViewSet):
    queryset = SocialPlatform.objects.all()
    serializer_class = SocialPlatformSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name']
    ordering_fields = ['name', 'id']

class SocialAccountViewSet(viewsets.ModelViewSet):
    queryset = SocialAccount.objects.select_related('platform').all()
    serializer_class = SocialAccountSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['account_name', 'platform__name']
    ordering_fields = ['account_name', 'platform__name']