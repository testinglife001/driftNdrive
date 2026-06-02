from rest_framework import viewsets
from .models import SocialMediaManagerItem
from .serializers import SocialMediaManagerItemSerializer


class SocialMediaManagerItemViewSet(viewsets.ModelViewSet):
    queryset = SocialMediaManagerItem.objects.all()
    serializer_class = SocialMediaManagerItemSerializer
