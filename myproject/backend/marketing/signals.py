# marketing/signals.py
import logging
from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
logger = logging.getLogger(__name__)

@receiver(post_save, sender="marketing.ProductImage")
def sync_product_image_to_posts(sender, instance, created, **kwargs):
    from .models import PostImage, GeneratedPost
    url = instance.effective_url
    if not url: return
    for post in GeneratedPost.objects.filter(product=instance.product).exclude(status="posted"):
        PostImage.objects.update_or_create(
            post=post, order=instance.order,
            defaults={"image_url":url,"alt_text":instance.alt_text or "",
                      "meta_description":instance.meta_description or ""},
        )

@receiver(post_delete, sender="marketing.ProductImage")
def remove_product_image_from_posts(sender, instance, **kwargs):
    from .models import PostImage, GeneratedPost
    ids = (GeneratedPost.objects.filter(product=instance.product)
           .exclude(status="posted").values_list("id",flat=True))
    PostImage.objects.filter(post_id__in=ids, order=instance.order,
                              image_url=instance.effective_url).delete()
