# 2) cars/services/helpers.py
from urllib.parse import urljoin
from django.conf import settings


def get_cloudinary_url(resource) -> str:
    if not resource:
        return ""

    url = getattr(resource, "url", "")

    if url.startswith("//"):
        url = "https:" + url

    if url.startswith("http://"):
        url = url.replace("http://", "https://")

    return url


def get_car_image_url(car) -> str:
    """
    Resolve the best available image URL for a car.

    Prefer the uploaded Cloudinary image, then fall back to the external
    image_url field used by some records.
    """
    image_url = get_cloudinary_url(getattr(car, "main_image", None))
    if image_url:
        return image_url

    fallback_url = getattr(car, "image_url", "") or ""
    if fallback_url.startswith("http://"):
        fallback_url = fallback_url.replace("http://", "https://")
    return fallback_url


def build_absolute_url(path: str) -> str:
    base = (settings.SITE_BASE_URL or "").rstrip("/") + "/"
    path = (path or "").lstrip("/")
    return urljoin(base, path)
