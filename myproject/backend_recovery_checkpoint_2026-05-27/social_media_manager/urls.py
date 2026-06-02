from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import SocialMediaManagerItemViewSet

router = DefaultRouter()
router.register('items', SocialMediaManagerItemViewSet, basename='social_media_manager-item')

urlpatterns = [
    path('', include(router.urls)),
]
