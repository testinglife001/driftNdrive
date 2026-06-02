from rest_framework import viewsets
from .models import CarsItem
from .serializers import CarsItemSerializer


class CarsItemViewSet(viewsets.ModelViewSet):
    queryset = CarsItem.objects.all()
    serializer_class = CarsItemSerializer
