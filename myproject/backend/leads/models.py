# leads/models.py

from django.db import models
from cars.models import Car


class Lead(models.Model):

    car = models.ForeignKey(Car,on_delete=models.CASCADE)

    name = models.CharField(max_length=100)

    phone = models.CharField(max_length=20)

    email = models.EmailField(blank=True)

    message = models.TextField(blank=True)

    source = models.CharField(max_length=50,default="website")

    status = models.CharField(max_length=50,default="new")

    created_at = models.DateTimeField(auto_now_add=True)