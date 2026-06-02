from rest_framework import viewsets
from .models import EngagementItem
from .serializers import EngagementItemSerializer


class EngagementItemViewSet(viewsets.ModelViewSet):
    queryset = EngagementItem.objects.all()
    serializer_class = EngagementItemSerializer
