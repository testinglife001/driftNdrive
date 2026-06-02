from rest_framework import serializers
from .models import VenvItem


class VenvItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = VenvItem
        fields = '__all__'
