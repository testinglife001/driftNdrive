from rest_framework import serializers
from .models import LeadsItem


class LeadsItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = LeadsItem
        fields = '__all__'
