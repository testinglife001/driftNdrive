# cars/services/facebook_app_ads.py
import requests
from django.conf import settings


def create_car_sales_ad(car):

    account_id = settings.FACEBOOK_AD_ACCOUNT_ID
    token = settings.FACEBOOK_ACCESS_TOKEN

    payload = {
        "name": f"{car.brand} {car.model_name} {car.model_year} Promotion",
        "objective": "OUTCOME_TRAFFIC",
        "status": "PAUSED",
        "special_ad_categories": [],
    }

    response = requests.post(
        f"https://graph.facebook.com/v25.0/{account_id}/campaigns",
        params={"access_token": token},
        json=payload,
    )

    data = response.json()

    if "error" in data:
        raise Exception(data)

    return data["id"]
