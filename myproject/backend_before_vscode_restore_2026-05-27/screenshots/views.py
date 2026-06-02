from rest_framework import viewsets
from .models import ScreenshotsItem
from .serializers import ScreenshotsItemSerializer


class ScreenshotsItemViewSet(viewsets.ModelViewSet):
    queryset = ScreenshotsItem.objects.all()
    serializer_class = ScreenshotsItemSerializer
