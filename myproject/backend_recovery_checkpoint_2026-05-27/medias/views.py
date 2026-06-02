from rest_framework import viewsets
from .models import MediasItem
from .serializers import MediasItemSerializer


class MediasItemViewSet(viewsets.ModelViewSet):
    queryset = MediasItem.objects.all()
    serializer_class = MediasItemSerializer
