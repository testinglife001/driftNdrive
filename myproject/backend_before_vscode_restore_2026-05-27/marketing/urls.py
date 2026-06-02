from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import MarketingItemViewSet

router = DefaultRouter()
router.register('items', MarketingItemViewSet, basename='marketing-item')

urlpatterns = [
    path('', include(router.urls)),
]
