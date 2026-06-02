from rest_framework import viewsets
from .models import TempImagesItem
from .serializers import TempImagesItemSerializer


class TempImagesItemViewSet(viewsets.ModelViewSet):
    queryset = TempImagesItem.objects.all()
    serializer_class = TempImagesItemSerializer
