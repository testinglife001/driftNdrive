social_media_manager/apps.py
from django.apps import AppConfig


class SocialMediaManagerConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "social_media_manager"
    verbose_name = "Social Media Manager"

    def ready(self):
        import social_media_manager.signals