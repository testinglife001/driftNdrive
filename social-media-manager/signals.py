social_media_manager/signals.py
"""
Signals for social media automation.
"""

from django.db.models.signals import post_save
from django.dispatch import receiver

from cars.models import Car


@receiver(post_save, sender=Car)
def auto_create_social_post(sender, instance, created, **kwargs):
    """
    Automatically create a social media draft when a vehicle is added.
    """
    if created:
        from social_media_manager.services.vehicle_marketing import create_vehicle_post

        create_vehicle_post(instance)