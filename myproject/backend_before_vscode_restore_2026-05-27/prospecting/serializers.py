from rest_framework import serializers
from .models import ProspectingItem


class ProspectingItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProspectingItem
        fields = '__all__'
