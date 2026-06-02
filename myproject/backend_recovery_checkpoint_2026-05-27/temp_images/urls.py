from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import TempImagesItemViewSet

router = DefaultRouter()
router.register('items', TempImagesItemViewSet, basename='temp_images-item')

urlpatterns = [
    path('', include(router.urls)),
]
