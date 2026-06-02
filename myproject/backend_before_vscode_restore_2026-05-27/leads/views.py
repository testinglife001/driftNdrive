from rest_framework import viewsets
from .models import LeadsItem
from .serializers import LeadsItemSerializer


class LeadsItemViewSet(viewsets.ModelViewSet):
    queryset = LeadsItem.objects.all()
    serializer_class = LeadsItemSerializer
