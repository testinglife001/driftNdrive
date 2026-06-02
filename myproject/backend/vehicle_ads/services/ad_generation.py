# # vehicle_ads/services/ad_generation.py 
from django.db import transaction

from vehicle_ads.services.ai_service import extract_vehicle_data, generate_ad_content
from vehicle_ads.utils.logging import get_logger

logger = get_logger(__name__)


def generate_ad(ad):
    """
    Full pipeline:
    1. mark processing
    2. extract vehicle data
    3. generate marketing content
    4. save everything
    """
    ad.mark_processing()

    try:
        extracted = extract_vehicle_data(ad.raw_vehicle_text)
        content = generate_ad_content(extracted, ad.raw_vehicle_text)

        with transaction.atomic():
            ad.vehicle_code = extracted.get("vehicle_code", "")
            ad.model = extracted.get("model", "")
            ad.grade = extracted.get("grade", "")
            ad.year = extracted.get("year", "")
            ad.engine = extracted.get("engine", "")
            ad.transmission = extracted.get("transmission", "")
            ad.mileage = extracted.get("mileage", "")
            ad.color = extracted.get("color", "")
            ad.seating = extracted.get("seating", "")
            ad.auction_grade = extracted.get("auction_grade", "")
            ad.price = extracted.get("price", "")
            ad.contact_phone = extracted.get("contact_phone", "")
            ad.location = extracted.get("location", "")
            ad.features = extracted.get("features", [])
            ad.services = extracted.get("services", [])

            ad.generated_main_post = content.get("main_post", "")
            ad.facebook_boost_ad = content.get("facebook_boost_ad", "")
            ad.headline_options = content.get("headline_options", [])
            ad.engagement_strategy = content.get("engagement_strategy", "")
            ad.video_script = content.get("video_script", "")
            ad.seo_keywords = content.get("seo_keywords", [])
            ad.hashtags = content.get("hashtags", [])

            ad.status = ad.__class__.status.field.default
            ad.save()

        ad.mark_generated()
        logger.info("Ad #%s generated successfully", ad.pk)
        return ad

    except Exception as exc:
        ad.mark_failed(str(exc))
        logger.exception("Ad generation failed for #%s", ad.pk)
        raise