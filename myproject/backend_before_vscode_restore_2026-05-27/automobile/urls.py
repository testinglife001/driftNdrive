from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import AutomobileItemViewSet

router = DefaultRouter()
router.register('items', AutomobileItemViewSet, basename='automobile-item')

urlpatterns = [
    path('', include(router.urls)),
]
