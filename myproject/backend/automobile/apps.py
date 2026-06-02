from django.apps import AppConfig


class AutomobileConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'automobile'
    
    def ready(self):
        try:
            from . import admin_groups  # Register admin
        except Exception:
            pass
