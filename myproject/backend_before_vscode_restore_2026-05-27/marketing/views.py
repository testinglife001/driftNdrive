from rest_framework import viewsets
from .models import MarketingItem
from .serializers import MarketingItemSerializer


class MarketingItemViewSet(viewsets.ModelViewSet):
    queryset = MarketingItem.objects.all()
    serializer_class = MarketingItemSerializer
