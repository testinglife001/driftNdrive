# engagement/views.py

from rest_framework import generics
from .models import Favorite,Compare
from .serializers import FavoriteSerializer,CompareSerializer



class FavoriteListCreate(generics.ListCreateAPIView):

    queryset = Favorite.objects.all()

    serializer_class = FavoriteSerializer



class CompareListCreate(generics.ListCreateAPIView):

    queryset = Compare.objects.all()

    serializer_class = CompareSerializer