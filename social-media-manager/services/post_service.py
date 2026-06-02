social_media_manager/services/post_service.py
from django.utils import timezone


def publish_due_posts(now=None):
    """
    Fetch scheduled posts and publish them.
    """

    from social_media_manager.models.social_post import SocialPost

    if not now:
        now = timezone.now()

    posts = SocialPost.objects.filter(
        status="scheduled",
        scheduled_time__lte=now,
    )

    for post in posts:
        # placeholder publishing logic
        post.status = "publishing"
        post.save()