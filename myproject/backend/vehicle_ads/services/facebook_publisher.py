# facebook_publisher.py
"""
Facebook Publisher Service.
"""

import requests
from django.conf import settings

from vehicle_ads.utils.logging import get_logger, log_fb_call
from vehicle_ads.utils.validators import validate_facebook_credentials

logger = get_logger(__name__)


class FacebookPublisherError(Exception):
    pass


def _graph_base_url() -> str:
    version = getattr(settings, "FACEBOOK_API_VERSION", "v18.0")
    return f"https://graph.facebook.com/{version}"


def _graph_url(endpoint: str) -> str:
    return f"{_graph_base_url()}/{endpoint.lstrip('/')}"


def _build_post_message(ad) -> str:
    message = (ad.generated_main_post or "").strip()

    hashtags = ad.hashtags or []
    if hashtags:
        normalized = []
        for tag in hashtags:
            tag = str(tag).strip()
            if not tag:
                continue
            normalized.append(tag if tag.startswith("#") else f"#{tag}")

        if normalized:
            message = f"{message}\n\n{' '.join(normalized)}".strip()

    return message


@log_fb_call("publish_post")
def publish_ad_to_facebook(ad, image_url: str = "") -> str:
    page_id = getattr(settings, "FACEBOOK_PAGE_ID", "")
    access_token = getattr(settings, "FACEBOOK_ACCESS_TOKEN", "")

    try:
        validate_facebook_credentials(page_id, access_token)
    except Exception as exc:
        raise FacebookPublisherError(str(exc)) from exc

    message = _build_post_message(ad)
    if not message:
        raise FacebookPublisherError("Cannot publish because generated_main_post is empty.")

    if image_url:
        endpoint = f"{page_id}/photos"
        payload = {
            "url": image_url,
            "caption": message,
            "access_token": access_token,
        }
    else:
        endpoint = f"{page_id}/feed"
        payload = {
            "message": message,
            "access_token": access_token,
        }

    url = _graph_url(endpoint)

    try:
        response = requests.post(url, data=payload, timeout=30)
    except requests.RequestException as exc:
        raise FacebookPublisherError(f"Network error calling Facebook API: {exc}") from exc

    try:
        data = response.json()
    except ValueError as exc:
        raise FacebookPublisherError(
            f"Facebook API returned invalid JSON. Status code: {response.status_code}"
        ) from exc

    if not response.ok or "error" in data:
        error_info = data.get("error", {})
        message = error_info.get("message") or response.text or "Unknown Facebook API error"
        code = error_info.get("code", "unknown")
        raise FacebookPublisherError(f"Facebook API error {code}: {message}")

    post_id = data.get("id")
    if not post_id:
        raise FacebookPublisherError("Facebook API did not return a post ID.")

    logger.info("Published VehicleAd #%s to Facebook. post_id=%s", ad.pk, post_id)
    return post_id






def get_post_insights(post_id: str) -> dict:
    access_token = getattr(settings, "FACEBOOK_ACCESS_TOKEN", "")
    if not access_token:
        return {}

    url = _graph_url(f"{post_id}/insights")
    params = {
        "metric": "post_impressions,post_engaged_users,post_reach",
        "access_token": access_token,
    }

    try:
        response = requests.get(url, params=params, timeout=20)
        response.raise_for_status()
        data = response.json()
    except Exception as exc:
        logger.warning("Could not fetch insights for post %s: %s", post_id, exc)
        return {}

    insights = {}
    for item in data.get("data", []):
        name = item.get("name")
        values = item.get("values", [])
        if name and values:
            insights[name] = values[-1].get("value", 0)

    return insights









