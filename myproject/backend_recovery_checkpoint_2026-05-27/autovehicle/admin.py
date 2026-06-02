from django.contrib import admin
from .models import AutoVehicle, AutomationLog, FacebookPostLog


@admin.register(AutoVehicle)
class AutoVehicleAdmin(admin.ModelAdmin):
    list_display = ('id', 'vehicle_type', 'year', 'make', 'model', 'price')
    search_fields = ('make', 'model')


@admin.register(AutomationLog)
class AutomationLogAdmin(admin.ModelAdmin):
    list_display = ('autovehicle', 'status', 'created_at')


@admin.register(FacebookPostLog)
class FacebookPostLogAdmin(admin.ModelAdmin):
    list_display = ('autovehicle', 'group_url', 'status', 'created_at')
