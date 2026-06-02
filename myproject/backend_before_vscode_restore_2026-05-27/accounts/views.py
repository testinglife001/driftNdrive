from rest_framework import viewsets
from .models import AccountsItem
from .serializers import AccountsItemSerializer


class AccountsItemViewSet(viewsets.ModelViewSet):
    queryset = AccountsItem.objects.all()
    serializer_class = AccountsItemSerializer
