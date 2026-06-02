from rest_framework import viewsets
from .models import AutovehicleItem
from .serializers import AutovehicleItemSerializer


class AutovehicleItemViewSet(viewsets.ModelViewSet):
    queryset = AutovehicleItem.objects.all()
    serializer_class = AutovehicleItemSerializer
