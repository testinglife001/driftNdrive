from django.contrib import admin
from .models import MarketingItem


@admin.register(MarketingItem)
class MarketingItemAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'is_active', 'created_at')
    search_fields = ('name',)
    list_filter = ('is_active',)
