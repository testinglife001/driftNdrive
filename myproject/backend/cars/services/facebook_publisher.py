# 4) cars/services/facebook_publisher.py
import requests
from django.conf import settings

from .helpers import get_car_image_url, get_cloudinary_url


class FacebookPublisherError(Exception):
    pass


def graph_url(path: str) -> str:
    version = settings.FACEBOOK_API_VERSION.strip("/")
    return f"https://graph.facebook.com/{version}/{path.lstrip('/')}"


def _parse_response(response: requests.Response) -> dict:
    try:
        data = response.json()
    except Exception:
        data = {"raw_text": response.text}

    if not response.ok or "error" in data:
        raise FacebookPublisherError(str(data))

    return data


def _get_page_token() -> str:
    token = getattr(settings, "FACEBOOK_ACCESS_TOKEN", "")
    if not token:
        raise FacebookPublisherError("FACEBOOK_ACCESS_TOKEN is missing.")
    return token


def _get_page_id() -> str:
    page_id = getattr(settings, "FACEBOOK_PAGE_ID", "")
    if not page_id:
        raise FacebookPublisherError("FACEBOOK_PAGE_ID is missing.")
    return page_id


def publish_page_photo(car) -> str:
    page_id = _get_page_id()
    access_token = _get_page_token()

    image_url = get_car_image_url(car)
    if not image_url:
        raise FacebookPublisherError("Car main_image is missing.")

    message = car.generated_post or car.generated_marketplace_copy or car.title

    payload = {
        "url": image_url,
        "message": message,
        "access_token": access_token,
        "published": "true",
    }

    response = requests.post(
        graph_url(f"{page_id}/photos"),
        data=payload,
        timeout=30,
    )
    data = _parse_response(response)
    return data.get("post_id") or data.get("id") or ""


def publish_page_video(car) -> str:
    page_id = _get_page_id()
    access_token = _get_page_token()

    video_url = get_cloudinary_url(car.video_clip)
    if not video_url:
        return ""

    payload = {
        "file_url": video_url,
        "description": car.generated_reel_caption or car.generated_post or car.title,
        "access_token": access_token,
        "published": "true",
    }

    response = requests.post(
        graph_url(f"{page_id}/videos"),
        data=payload,
        timeout=90,
    )
    data = _parse_response(response)
    return data.get("id", "")


def publish_story_placeholder(car) -> dict:
    """
    Meta does not provide a simple general-purpose Page Story publishing flow
    like a standard feed photo post in this architecture.
    Keep AI-generated story copy in admin/API for manual use or future extension.
    """
    return {
        "success": True,
        "message": "Story copy generated and ready for manual publishing.",
        "story_copy": car.generated_story_copy,
    }







'''
import requests
from django.conf import settings

from .helpers import get_cloudinary_url


class FacebookPublisherError(Exception):
    pass


def graph_url(path: str) -> str:
    version = settings.FACEBOOK_API_VERSION.strip("/")
    return f"https://graph.facebook.com/{version}/{path.lstrip('/')}"


def _parse_response(response: requests.Response) -> dict:
    try:
        data = response.json()
    except Exception:
        data = {"raw_text": response.text}

    if not response.ok or "error" in data:
        raise FacebookPublisherError(str(data))
    
    if response.status_code >= 500:
        raise FacebookPublisherError("Facebook server error")

    return data




def _get_page_token() -> str:
    token = getattr(settings, "FACEBOOK_ACCESS_TOKEN", "")
    if not token:
        raise FacebookPublisherError("FACEBOOK_ACCESS_TOKEN is missing.")
    return token


def _get_page_id() -> str:
    page_id = getattr(settings, "FACEBOOK_PAGE_ID", "")
    if not page_id:
        raise FacebookPublisherError("FACEBOOK_PAGE_ID is missing.")
    return page_id


def publish_page_photo(car) -> str:
    page_id = _get_page_id()
    access_token = _get_page_token()

    image_url = get_cloudinary_url(car.main_image)
    if not image_url:
        raise FacebookPublisherError("Car main_image is missing.")

    message = car.generated_post or car.generated_marketplace_copy or car.title

    payload = {
        "url": image_url,
        "message": message,
        "access_token": access_token,
        "published": "true",
    }

    response = requests.post(
        graph_url(f"{page_id}/photos"),
        data=payload,
        timeout=30,
    )
    data = _parse_response(response)
    return data.get("post_id") or data.get("id") or ""


def publish_page_video(car) -> str:
    page_id = _get_page_id()
    access_token = _get_page_token()

    video_url = get_cloudinary_url(car.video_clip)
    if not video_url:
        return ""

    payload = {
        "file_url": video_url,
        "description": car.generated_reel_caption or car.generated_post or car.title,
        "access_token": access_token,
        "published": "true",
    }

    response = requests.post(
        graph_url(f"{page_id}/videos"),
        data=payload,
        timeout=90,
    )
    data = _parse_response(response)
    return data.get("id", "")


def publish_story_placeholder(car) -> dict:
    """
    Meta does not provide a simple general-purpose Page Story publishing flow
    like a standard feed photo post in this architecture.
    Keep AI-generated story copy in admin/API for manual use or future extension.
    """
    return {
        "success": True,
        "message": "Story copy generated and ready for manual publishing.",
        "story_copy": car.generated_story_copy,
    }
'''







'''
# cars/services/facebook_publisher.py
import requests
from django.conf import settings


class FacebookPublisherError(Exception):
    pass


def graph_url(path: str) -> str:
    return f"https://graph.facebook.com/{settings.FB_GRAPH_VERSION}/{path.lstrip('/')}"


def publish_page_photo(car) -> str:
    if not settings.FB_PAGE_ID or not settings.FB_PAGE_ACCESS_TOKEN:
        raise FacebookPublisherError("Facebook page credentials are missing.")

    if not car.main_image:
        raise FacebookPublisherError("Car main_image is missing.")

    payload = {
        "url": car.main_image.url,
        "caption": car.generated_post or car.generated_marketplace_copy or car.title,
        "access_token": settings.FB_PAGE_ACCESS_TOKEN,
    }

    response = requests.post(
        graph_url(f"{settings.FB_PAGE_ID}/photos"),
        data=payload,
        timeout=30,
    )
    data = response.json()

    if not response.ok or "error" in data:
        raise FacebookPublisherError(str(data))

    return data.get("post_id") or data.get("id") or ""


def publish_page_video(car) -> str:
    if not car.video_clip:
        return ""

    payload = {
        "file_url": car.video_clip.url,
        "description": car.generated_reel_caption or car.generated_post or car.title,
        "access_token": settings.FB_PAGE_ACCESS_TOKEN,
    }

    response = requests.post(
        graph_url(f"{settings.FB_PAGE_ID}/videos"),
        data=payload,
        timeout=60,
    )
    data = response.json()

    if not response.ok or "error" in data:
        raise FacebookPublisherError(str(data))

    return data.get("id", "")
'''

