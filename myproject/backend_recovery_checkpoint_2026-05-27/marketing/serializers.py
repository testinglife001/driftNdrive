from rest_framework import serializers
from .models import MarketingItem


class MarketingItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = MarketingItem
        fields = '__all__'
