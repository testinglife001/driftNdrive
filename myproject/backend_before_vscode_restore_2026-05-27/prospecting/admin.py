from django.contrib import admin
from .models import ProspectingItem


@admin.register(ProspectingItem)
class ProspectingItemAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'is_active', 'created_at')
    search_fields = ('name',)
    list_filter = ('is_active',)
