social_media_manager/models/campaign.py
from django.db import models


class Campaign(models.Model):

    name = models.CharField(max_length=255)

    start_date = models.DateField()
    end_date = models.DateField()

    budget = models.DecimalField(max_digits=10, decimal_places=2)

    created_at = models.DateTimeField(auto_now_add=True)


class CampaignPost(models.Model):

    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE)

    post_id = models.IntegerField()


class CampaignBudget(models.Model):

    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE)

    amount = models.DecimalField(max_digits=10, decimal_places=2)