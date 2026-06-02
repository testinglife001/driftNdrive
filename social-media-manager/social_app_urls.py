# social_media_manager/urls.py

from django.urls import path, include
from rest_framework.routers import DefaultRouter
from social_media_manager.views.social_platform import SocialPlatformViewSet, SocialAccountViewSet
from social_media_manager.views.content import SocialPostViewSet, PostMediaViewSet, PostTemplateViewSet

router = DefaultRouter()
# Social Platforms
router.register(r'social-platforms', SocialPlatformViewSet)
router.register(r'social-accounts', SocialAccountViewSet)

# Content
router.register(r'posts', SocialPostViewSet)
router.register(r'post-media', PostMediaViewSet)
router.register(r'post-templates', PostTemplateViewSet)

urlpatterns = [
    path('api/', include(router.urls)),
]
