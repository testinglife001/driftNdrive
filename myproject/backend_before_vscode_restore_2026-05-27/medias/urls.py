from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import MediasItemViewSet

router = DefaultRouter()
router.register('items', MediasItemViewSet, basename='medias-item')

urlpatterns = [
    path('', include(router.urls)),
]
