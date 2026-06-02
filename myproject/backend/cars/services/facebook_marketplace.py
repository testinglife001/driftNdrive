# cars/services/facebook_marketplace.py
import requests
from django.conf import settings
from .helpers import build_absolute_url, get_cloudinary_url


class FacebookMarketplaceError(Exception):
    pass


def publish_marketplace_listing(car):
    """
    Create a Facebook Marketplace listing using Graph API
    """

    page_id = settings.FACEBOOK_PAGE_ID
    token = settings.FACEBOOK_ACCESS_TOKEN

    image_url = get_cloudinary_url(car.main_image)
    url = build_absolute_url(car.public_url)

    payload = {
        "title": f"{car.model_year} {car.brand} {car.model_name}",
        "description": car.generated_marketplace_copy or car.generated_post,
        "price": str(int(car.price)),
        "currency": car.currency,
        "availability": "in stock",
        "condition": "used",
        "image_url": image_url,
        "link": url,
    }

    response = requests.post(
        f"https://graph.facebook.com/v25.0/{page_id}/vehicle_listings",
        params={"access_token": token},
        json=payload,
        timeout=30,
    )

    data = response.json()

    if not response.ok or "error" in data:
        raise FacebookMarketplaceError(data)

    return data.get("id")
