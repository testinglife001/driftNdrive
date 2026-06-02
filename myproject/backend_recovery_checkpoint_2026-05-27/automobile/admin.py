from django.contrib import admin
from .models import Automobile, AutomobileContent


@admin.register(Automobile)
class AutomobileAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'status', 'created_at')
    search_fields = ('title', 'make', 'model')
    list_filter = ('status', 'created_at')


@admin.register(AutomobileContent)
class AutomobileContentAdmin(admin.ModelAdmin):
    list_display = ('id', 'automobile', 'created_at')
    search_fields = ('automobile__title',)
