from celery import shared_task
from .models import VehicleAd
from .services.ad_generator import generate_ad
from .services.facebook_publisher import publish_ad_to_facebook


@shared_task(bind=True, max_retries=3)
def generate_ad_async(self, ad_id):
    try:
        ad = VehicleAd.objects.get(pk=ad_id)
        generate_ad(ad)

    except Exception as exc:
        raise self.retry(exc=exc, countdown=60)
    


@shared_task(bind=True, max_retries=3)
def generate_ad_task(self, ad_id):
    from .models import VehicleAd
    from .services.ad_generator import generate_ad

    try:
        ad = VehicleAd.objects.get(pk=ad_id)
        generate_ad(ad)
    except Exception as exc:
        raise self.retry(exc=exc, countdown=60)



@shared_task(bind=True, max_retries=3)
def publish_ad_task(self, ad_id):
    try:
        ad = VehicleAd.objects.get(pk=ad_id)
        fb_id = publish_ad_to_facebook(ad)
        ad.mark_published(fb_id)

    except Exception as exc:
        raise self.retry(exc=exc, countdown=120)




@shared_task
def auto_publish_generated_ads():
    from .models import VehicleAd
    from .services.facebook_publisher import publish_ad_to_facebook

    ads = VehicleAd.objects.filter(status="generated")

    for ad in ads:
        try:
            fb_id = publish_ad_to_facebook(ad)
            ad.mark_published(fb_id)
        except Exception:
            pass


