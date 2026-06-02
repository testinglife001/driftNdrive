import requests
import json
import logging
from django.conf import settings
from .helpers import build_absolute_url, get_cloudinary_url
import time
time.sleep(2)

logger = logging.getLogger(__name__)

class MetaCatalogError(Exception):
    """Raised when Meta Catalog API returns an error"""
    pass

def _get_graph_url(path: str) -> str:
    version = getattr(settings, "FACEBOOK_API_VERSION", "v22.0").strip("/")
    return f"https://graph.facebook.com/{version}/{path.lstrip('/')}"

def _get_catalog_credentials() -> tuple:
    catalog_id = getattr(settings, "META_CATALOG_ID", "")
    access_token = getattr(settings, "FACEBOOK_ACCESS_TOKEN", "")
    if not catalog_id or not access_token:
        raise MetaCatalogError("META_CATALOG_ID or FACEBOOK_ACCESS_TOKEN is missing.")
    return catalog_id, access_token

def sync_car_to_catalog(car) -> str:
    """
    Syncs a car to Meta Commerce Catalog using the VEHICLE item type.
    This is preferred for automotive dynamic ads.
    """
    catalog_id, access_token = _get_catalog_credentials()
    
    image_url = get_cloudinary_url(car.main_image)
    if not image_url:
        raise MetaCatalogError("Car main_image is missing.")

    retailer_id = f"car-{car.pk}"
    
    # Build detailed vehicle data for Meta Automotive Catalog
    vehicle_data = {
        "retailer_id": retailer_id,
        "vehicle_id": retailer_id,
        "title": f"{car.model_year} {car.brand} {car.model_name}",
        "description": (car.generated_marketplace_copy or car.generated_post or car.title or "")[:5000],
        "availability": "out of stock" if car.is_sold else "in stock",
        "condition": "used",
        "price": f"{float(car.price):.0f} {car.currency}",
        "link": build_absolute_url(car.public_url),
        "image_link": image_url,
        
        # Automotive Specific Fields
        "make": car.brand,
        "model": car.model_name,
        "year": car.model_year,
        "mileage.value": car.mileage or 0,
        "mileage.unit": "KM",
        "fuel_type": car.fuel_type or "petrol",
        "transmission": car.transmission or "automatic",
        "exterior_color": car.color or "unknown",
        "state_of_vehicle": "used",
        "body_style": "sedan", # Default or map from features
    }

    payload = {
        "item_type": "VEHICLE",
        "requests": json.dumps([
            {
                "method": "UPDATE", # UPSERT behavior
                "retailer_id": retailer_id,
                "data": vehicle_data,
            }
        ]),
        "access_token": access_token,
    }

    response = requests.post(
        _get_graph_url(f"{catalog_id}/items_batch"),
        data=payload,
        timeout=60,
    )

    data = response.json()
    
    if not response.ok or "error" in data:
        logger.error(f"Meta Catalog Error: {data}")
        raise MetaCatalogError(str(data))

    # Check for validation errors in the response
    if "validation_status" in data:
        errors = data["validation_status"][0].get("errors", [])
        if errors:
            logger.warning(f"Meta Catalog Validation Warnings: {errors}")
            # We still return success if the item was accepted but had minor warnings

    return retailer_id
