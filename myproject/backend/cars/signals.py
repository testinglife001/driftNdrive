# cars/signals.py
from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import Car
from .tasks import sync_catalog_task


# @receiver(post_save, sender=Car)
# def auto_sync_catalog(sender, instance, created, **kwargs):
#     if created and not instance.is_sold:
#         sync_catalog_task.delay(instance.pk)