from rest_framework import serializers
from .models import EngagementItem


class EngagementItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = EngagementItem
        fields = '__all__'
