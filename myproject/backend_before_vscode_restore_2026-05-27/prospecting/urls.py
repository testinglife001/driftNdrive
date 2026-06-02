from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import ProspectingItemViewSet

router = DefaultRouter()
router.register('items', ProspectingItemViewSet, basename='prospecting-item')

urlpatterns = [
    path('', include(router.urls)),
]
