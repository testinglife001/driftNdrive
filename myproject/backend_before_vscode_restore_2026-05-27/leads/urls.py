from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import LeadsItemViewSet

router = DefaultRouter()
router.register('items', LeadsItemViewSet, basename='leads-item')

urlpatterns = [
    path('', include(router.urls)),
]
