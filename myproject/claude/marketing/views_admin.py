# marketing/views_admin.py
from django.contrib.admin.views.decorators import staff_member_required
from django.contrib import messages
from django.shortcuts import redirect, get_object_or_404, render
from django.urls import reverse

from .models import (GeneratedPost, AdCampaign, FacebookStory, FacebookReel,
                     BannerVideo, CatalogListing, GroupPostQueue)
from .tasks import (publish_post_to_facebook, regenerate_post_new_version,
                    publish_facebook_story, regenerate_story_new_version,
                    publish_facebook_reel, regenerate_reel_new_version,
                    publish_banner_video, sync_catalog_listing)
from .services.groups_service import GroupsService


@staff_member_required
def publish_post_now(request, post_id):
    post = get_object_or_404(GeneratedPost, id=post_id)
    publish_post_to_facebook.delay(post.id)
    messages.success(request, f"✅ Publishing queued: {post.slug}")
    return redirect(reverse("admin:marketing_generatedpost_changelist"))


@staff_member_required
def regenerate_post_now(request, post_id):
    post   = get_object_or_404(GeneratedPost, id=post_id)
    new_id = regenerate_post_new_version.delay(post.product_id, publish=False)
    messages.success(request, f"🔄 New version draft queued for: {post.product.display_name}")
    return redirect(reverse("admin:marketing_generatedpost_changelist"))


@staff_member_required
def publish_story_now(request, story_id):
    story = get_object_or_404(FacebookStory, id=story_id)
    publish_facebook_story.delay(story.id)
    messages.success(request, f"✅ Story publishing queued: {story.slug}")
    return redirect(reverse("admin:marketing_facebookstory_changelist"))


@staff_member_required
def regen_story_now(request, story_id):
    story = get_object_or_404(FacebookStory, id=story_id)
    regenerate_story_new_version.delay(story.product_id, publish=False)
    messages.success(request, f"🔄 New story draft queued for: {story.product.display_name}")
    return redirect(reverse("admin:marketing_facebookstory_changelist"))


@staff_member_required
def publish_reel_now(request, reel_id):
    reel = get_object_or_404(FacebookReel, id=reel_id)
    publish_facebook_reel.delay(reel.id)
    messages.success(request, f"✅ Reel publishing queued: {reel.slug}")
    return redirect(reverse("admin:marketing_facebookreel_changelist"))


@staff_member_required
def regen_reel_now(request, reel_id):
    reel = get_object_or_404(FacebookReel, id=reel_id)
    regenerate_reel_new_version.delay(reel.product_id, publish=False)
    messages.success(request, f"🔄 New reel draft queued for: {reel.product.display_name}")
    return redirect(reverse("admin:marketing_facebookreel_changelist"))


@staff_member_required
def publish_banner_now(request, banner_id):
    banner = get_object_or_404(BannerVideo, id=banner_id)
    publish_banner_video.delay(banner.id)
    messages.success(request, f"✅ Banner publishing queued: {banner.slug}")
    return redirect(reverse("admin:marketing_bannervideo_changelist"))


@staff_member_required
def launch_ad_now(request, campaign_id):
    campaign = get_object_or_404(AdCampaign, id=campaign_id)
    try:
        from .tasks import create_facebook_ad
        create_facebook_ad.delay(campaign.id)
        messages.success(request, f"🎯 Ad campaign queued — starts PAUSED: {campaign.slug}")
    except ImportError:
        messages.error(request, "⚠️ Ad tasks not available. Configure Meta Ad Account first.")
    return redirect(reverse("admin:marketing_adcampaign_changelist"))


@staff_member_required
def sync_listing_now(request, listing_id):
    listing = get_object_or_404(CatalogListing, id=listing_id)
    sync_catalog_listing.delay(listing.id)
    messages.success(request, f"🔄 Catalog sync queued: {listing.slug}")
    return redirect(reverse("admin:marketing_cataloglisting_changelist"))


@staff_member_required
def group_queue_detail(request, item_id):
    item = get_object_or_404(GroupPostQueue, id=item_id)
    return render(request, "admin/marketing/group_post_copy.html", {"item": item})


@staff_member_required
def mark_group_posted(request, item_id):
    from django.utils import timezone
    item = get_object_or_404(GroupPostQueue, id=item_id)
    GroupsService.mark_posted(item.id)
    messages.success(request, f"✅ Marked posted: {item.slug}")
    return redirect(reverse("admin:marketing_grouppostqueue_changelist"))
