from rest_framework import viewsets
from .models import VenvItem
from .serializers import VenvItemSerializer


class VenvItemViewSet(viewsets.ModelViewSet):
    queryset = VenvItem.objects.all()
    serializer_class = VenvItemSerializer
