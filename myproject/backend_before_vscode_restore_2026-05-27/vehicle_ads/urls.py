from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import VehicleAdsItemViewSet

router = DefaultRouter()
router.register('items', VehicleAdsItemViewSet, basename='vehicle_ads-item')

urlpatterns = [
    path('', include(router.urls)),
]
