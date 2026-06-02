from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import VenvItemViewSet

router = DefaultRouter()
router.register('items', VenvItemViewSet, basename='venv-item')

urlpatterns = [
    path('', include(router.urls)),
]
