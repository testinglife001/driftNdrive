from django.db import models


class FacebookGroup(models.Model):
    name = models.CharField(max_length=255)
    group_id = models.CharField(max_length=255, unique=True)
    url = models.URLField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name
