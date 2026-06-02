# 📁 marketing/services/publish_engine.py
from .facebook_service import FacebookService
from .instagram_service import InstagramService
# from .youtube_service import YouTubeService


class PublishEngine:

    @staticmethod
    def publish_all(post, page):
        image = post.product.images.first().effective_url if post.product.images.exists() else None

        # FACEBOOK
        fb = FacebookService.publish_photo(
            page.page_id,
            page.page_access_token,
            image,
            post.caption
        )

        # INSTAGRAM
        ig = None
        if page.instagram_business_id and image:
            ig = InstagramService.publish_image(
                page.instagram_business_id,
                image,
                post.caption,
                page.page_access_token
            )

        return {"facebook": fb, "instagram": ig}
    