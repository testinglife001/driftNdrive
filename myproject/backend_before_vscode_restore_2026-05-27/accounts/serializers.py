from rest_framework import serializers
from .models import AccountsItem


class AccountsItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = AccountsItem
        fields = '__all__'
