# vehicle_ads/urls.py
from django.urls import path

from .views import (
    AIGenerationReportView,
    GenerateAdView,
    PublishAdView,
    RegenerateAdView,
    VehicleAdDetailView,
    VehicleAdListView,
)

urlpatterns = [
    path("vehicle-ads/ai-generations/", AIGenerationReportView.as_view(), name="vehicle-ad-ai-generations"),
    path("vehicle-ads/generate/", GenerateAdView.as_view(), name="generate-ad"),
    path("vehicle-ads/", VehicleAdListView.as_view(), name="vehicle-ad-list"),
    path("vehicle-ads/<int:pk>/", VehicleAdDetailView.as_view(), name="vehicle-ad-detail"),
    path("vehicle-ads/<int:pk>/publish/", PublishAdView.as_view(), name="publish-ad"),
    path("vehicle-ads/<int:pk>/regenerate/", RegenerateAdView.as_view(), name="regenerate-ad"),
]
