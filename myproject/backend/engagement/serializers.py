# engagement/serializers.py

from rest_framework import serializers
from .models import Favorite,Compare
class FavoriteSerializer(serializers.ModelSerializer):

    class Meta:

        model = Favorite

        fields = "__all__"
class CompareSerializer(serializers.ModelSerializer):

    class Meta:

        model = Compare

        fields = "__all__"