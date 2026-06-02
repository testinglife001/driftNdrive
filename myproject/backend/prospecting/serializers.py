# 📁 prospecting/serializers.py

from rest_framework import serializers
from .models import ProspectSignal


class ProspectSignalSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProspectSignal
        fields = "__all__"
        