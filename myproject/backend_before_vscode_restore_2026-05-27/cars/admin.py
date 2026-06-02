from django.contrib import admin
from .models import CarsItem


@admin.register(CarsItem)
class CarsItemAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'is_active', 'created_at')
    search_fields = ('name',)
    list_filter = ('is_active',)
