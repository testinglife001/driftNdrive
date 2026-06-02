from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import AutovehicleItemViewSet

router = DefaultRouter()
router.register('items', AutovehicleItemViewSet, basename='autovehicle-item')

urlpatterns = [
    path('', include(router.urls)),
]
