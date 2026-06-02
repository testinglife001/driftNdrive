# vehicle_ads/services/image_search_service.py
# vehicle_ads/services/image_search_service.py
from django.conf import settings
from serpapi import GoogleSearch


def search_images(query):
    params = {
        "q": query,
        "tbm": "isch",
        "api_key": settings.SERPAPI_API_KEY,
    }

    results = GoogleSearch(params).get_dict()

    return [img["original"] for img in results.get("images_results", [])[:3]]






'''
from serpapi import GoogleSearch
from django.conf import settings


def search_images(query):
    params = {
        "q": query,
        "tbm": "isch",
        "api_key": settings.SERPAPI_API_KEY,
    }

    results = GoogleSearch(params).get_dict()

    return [
        img["original"]
        for img in results.get("images_results", [])[:3]
    ]
'''
    