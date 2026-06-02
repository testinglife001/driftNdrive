from rest_framework import viewsets
from .models import VehicleAdsItem
from .serializers import VehicleAdsItemSerializer


class VehicleAdsItemViewSet(viewsets.ModelViewSet):
    queryset = VehicleAdsItem.objects.all()
    serializer_class = VehicleAdsItemSerializer
