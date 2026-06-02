posts/filters.py

import django_filters
from .models import Post


class PostFilter(django_filters.FilterSet):

    platform = django_filters.CharFilter(field_name="platform__name")
    campaign = django_filters.NumberFilter(field_name="campaign__id")
    created_after = django_filters.DateTimeFilter(field_name="created_at", lookup_expr="gte")
    created_before = django_filters.DateTimeFilter(field_name="created_at", lookup_expr="lte")

    class Meta:
        model = Post
        fields = ["status", "platform", "campaign"]