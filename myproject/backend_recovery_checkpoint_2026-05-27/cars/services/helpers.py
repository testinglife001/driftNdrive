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


def build_absolute_url(path: str) -> str:
    base = (settings.SITE_BASE_URL or "").rstrip("/") + "/"
    path = (path or "").lstrip("/")
    return urljoin(base, path)