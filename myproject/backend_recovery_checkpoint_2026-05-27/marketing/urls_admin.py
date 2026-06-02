# marketing/urls_admin.py
from django.urls import path
from .views_admin import (
    publish_post_now, regenerate_post_now,
    publish_story_now, regen_story_now,
    publish_reel_now, regen_reel_now,
    publish_banner_now,
    launch_ad_now,
    sync_listing_now,
    group_queue_detail, mark_group_posted,
    diagnose_facebook_page,
)

urlpatterns = [
    # Posts
    path("marketing/publish-post/<int:post_id>/",       publish_post_now,    name="marketing_publish_post"),
    path("marketing/regenerate-post/<int:post_id>/",    regenerate_post_now, name="marketing_regenerate_post"),
    # Stories
    path("marketing/publish-story/<int:story_id>/",     publish_story_now,   name="marketing_publish_story"),
    path("marketing/regen-story/<int:story_id>/",       regen_story_now,     name="marketing_regen_story"),
    # Reels
    path("marketing/publish-reel/<int:reel_id>/",       publish_reel_now,    name="marketing_publish_reel"),
    path("marketing/regen-reel/<int:reel_id>/",         regen_reel_now,      name="marketing_regen_reel"),
    # Banners
    path("marketing/publish-banner/<int:banner_id>/",   publish_banner_now,  name="marketing_publish_banner"),
    # Ads
    path("marketing/launch-ad/<int:campaign_id>/",      launch_ad_now,       name="marketing_launch_ad"),
    # Catalog
    path("marketing/sync-listing/<int:listing_id>/",    sync_listing_now,    name="marketing_sync_listing"),
    # Groups
    path("marketing/group-queue/<int:item_id>/",        group_queue_detail,  name="marketing_group_queue_detail"),
    path("marketing/mark-group-posted/<int:item_id>/",  mark_group_posted,   name="marketing_mark_group_posted"),
    # Diagnostics
    path("marketing/diagnose-page/<int:page_id>/",      diagnose_facebook_page, name="marketing_diagnose_page"),
]
