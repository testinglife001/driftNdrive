from django.contrib import admin
from .models import TempImagesItem


@admin.register(TempImagesItem)
class TempImagesItemAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'is_active', 'created_at')
    search_fields = ('name',)
    list_filter = ('is_active',)
