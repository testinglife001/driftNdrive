social_media_manager/models/automation.py
from django.db import models


class AutomationRule(models.Model):

    name = models.CharField(max_length=200)

    is_active = models.BooleanField(default=True)


class AutomationTrigger(models.Model):

    rule = models.ForeignKey(AutomationRule, on_delete=models.CASCADE)

    trigger_type = models.CharField(max_length=100)


class AutomationAction(models.Model):

    rule = models.ForeignKey(AutomationRule, on_delete=models.CASCADE)

    action_type = models.CharField(max_length=100)