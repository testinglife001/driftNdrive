from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import EngagementItemViewSet

router = DefaultRouter()
router.register('items', EngagementItemViewSet, basename='engagement-item')

urlpatterns = [
    path('', include(router.urls)),
]
