from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import CarsItemViewSet

router = DefaultRouter()
router.register('items', CarsItemViewSet, basename='cars-item')

urlpatterns = [
    path('', include(router.urls)),
]
