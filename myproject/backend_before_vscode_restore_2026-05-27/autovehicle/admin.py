from django.contrib import admin
from .models import AutovehicleItem


@admin.register(AutovehicleItem)
class AutovehicleItemAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'is_active', 'created_at')
    search_fields = ('name',)
    list_filter = ('is_active',)
