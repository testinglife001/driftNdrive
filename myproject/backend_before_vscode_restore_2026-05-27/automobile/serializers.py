from rest_framework import serializers
from .models import AutomobileItem


class AutomobileItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = AutomobileItem
        fields = '__all__'
