from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import AccountsItemViewSet

router = DefaultRouter()
router.register('items', AccountsItemViewSet, basename='accounts-item')

urlpatterns = [
    path('', include(router.urls)),
]
