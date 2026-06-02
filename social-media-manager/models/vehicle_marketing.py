social_media_manager/models/vehicle_marketing.py
from django.db import models
from cars.models import Car


class VehiclePromotion(models.Model):

    vehicle = models.ForeignKey(Car, on_delete=models.CASCADE)

    post_id = models.IntegerField()

    created_at = models.DateTimeField(auto_now_add=True)


class InventoryPostTemplate(models.Model):

    name = models.CharField(max_length=200)

    template = models.TextField()