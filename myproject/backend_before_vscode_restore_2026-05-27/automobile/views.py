from rest_framework import viewsets
from .models import AutomobileItem
from .serializers import AutomobileItemSerializer


class AutomobileItemViewSet(viewsets.ModelViewSet):
    queryset = AutomobileItem.objects.all()
    serializer_class = AutomobileItemSerializer
