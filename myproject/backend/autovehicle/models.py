# autovehicle/models.py
from django.db import models

# Create your models here.
# from django.db import models


class AutoVehicle(models.Model):
    vehicle_type = models.CharField(max_length=100, default='Car')
    location = models.CharField(max_length=255, default='Dhaka, Bangladesh')
    year = models.IntegerField()
    make = models.CharField(max_length=255)
    model = models.CharField(max_length=255)
    mileage = models.CharField(max_length=255)
    body_type = models.CharField(max_length=255, default='Small Car')
    condition = models.CharField(max_length=255, default='Excellent')
    price = models.DecimalField(max_digits=12, decimal_places=2)
    fuel_type = models.CharField(max_length=255)
    transmission = models.CharField(max_length=255, default='Automatic')
    description = models.TextField()
    image_urls = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    ai_content_json = models.JSONField(default=dict, blank=True)
    ai_media_json = models.JSONField(default=dict, blank=True)

    def __str__(self):
        return f'{self.year} {self.make} {self.model}'


class AutomationLog(models.Model):
    autovehicle = models.ForeignKey(AutoVehicle, on_delete=models.CASCADE)
    status = models.CharField(max_length=50)
    message = models.TextField()
    screenshot = models.ImageField(upload_to='logs/', null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class FacebookPostLog(models.Model):
    autovehicle = models.ForeignKey(AutoVehicle, on_delete=models.CASCADE)
    group_url = models.URLField()
    status = models.CharField(max_length=100)
    message = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


