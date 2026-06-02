# engagement/models.py

from django.db import models
from django.conf import settings
from cars.models import Car



class Favorite(models.Model):

    user = models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE)

    car = models.ForeignKey(Car,on_delete=models.CASCADE)

    created_at = models.DateTimeField(auto_now_add=True)


class Compare(models.Model):

    user = models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE)

    car = models.ForeignKey(Car,on_delete=models.CASCADE)

    created_at = models.DateTimeField(auto_now_add=True)
