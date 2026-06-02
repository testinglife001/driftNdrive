# cars/services/facebook_ads.py
import requests
from django.conf import settings


def create_car_ad(car):
    access_token = settings.FACEBOOK_ACCESS_TOKEN
    ad_account_id = settings.FB_AD_ACCOUNT_ID

    image_url = getattr(car.main_image, "url", "")
    link = f"{settings.SITE_BASE_URL}/cars/{car.pk}/"
    whatsapp_link = f"https://wa.me/8801919930460?text=Interested in {car.title}"

    # 1️⃣ Create Campaign
    campaign = requests.post(
        f"https://graph.facebook.com/v25.0/act_{ad_account_id}/campaigns",
        data={
            "name": f"{car.title} Campaign",
            "objective": "OUTCOME_SALES",
            "status": "PAUSED",
            "access_token": access_token,
        },
    ).json()

    campaign_id = campaign.get("id")

    # 2️⃣ Ad Set (WhatsApp Click)
    adset = requests.post(
        f"https://graph.facebook.com/v25.0/act_{ad_account_id}/adsets",
        data={
            "name": f"{car.title} AdSet",
            "campaign_id": campaign_id,
            "billing_event": "IMPRESSIONS",
            "optimization_goal": "LINK_CLICKS",
            "daily_budget": 5000,
            "targeting": '{"geo_locations":{"countries":["BD"]}}',
            "status": "PAUSED",
            "access_token": access_token,
        },
    ).json()

    adset_id = adset.get("id")

    
    # 3️⃣ Creative
    creative = requests.post(
        f"https://graph.facebook.com/v25.0/act_{ad_account_id}/adcreatives",
        data={
            "name": car.title,
            "object_story_spec": {
                "link_data": {
                    "image_hash": "",
                    # "link": link,
                    "link": whatsapp_link,
                    "message": car.generated_boost_ad or car.title,
                }
            },
            "access_token": access_token,
        },
    ).json()

    creative_id = creative.get("id")

    # 4️⃣ Ad
    ad = requests.post(
        f"https://graph.facebook.com/v25.0/act_{ad_account_id}/ads",
        data={
            "name": car.title,
            "adset_id": adset_id,
            "creative": {"creative_id": creative_id},
            "status": "PAUSED",
            "access_token": access_token,
        },
    ).json()

    return ad
    