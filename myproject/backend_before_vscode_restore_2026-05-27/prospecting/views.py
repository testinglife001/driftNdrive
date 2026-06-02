from rest_framework import viewsets
from .models import ProspectingItem
from .serializers import ProspectingItemSerializer


class ProspectingItemViewSet(viewsets.ModelViewSet):
    queryset = ProspectingItem.objects.all()
    serializer_class = ProspectingItemSerializer
