# marketing/views_admin.py
from django.contrib.admin.views.decorators import staff_member_required
from django.contrib import messages
from django.shortcuts import redirect, get_object_or_404, render
from django.urls import reverse
import os
import json
import requests

from .models import (GeneratedPost, AdCampaign, FacebookStory, FacebookReel,
                     BannerVideo, CatalogListing, GroupPostQueue, FacebookPage)
from .tasks import (publish_post_to_facebook, regenerate_post_new_version,
                    publish_facebook_story, regenerate_story_new_version,
                    publish_facebook_reel, regenerate_reel_new_version,
                    publish_banner_video, sync_catalog_listing)
from .services.groups_service import GroupsService


@staff_member_required
def publish_post_now(request, post_id):
    from .models import FacebookPage
    if not FacebookPage.objects.filter(active=True).exists():
        messages.error(request, "No active Facebook Page found. Please add and activate a FacebookPage first.")
        return redirect(reverse("admin:marketing_generatedpost_changelist"))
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
    from .models import FacebookPage
    if not FacebookPage.objects.filter(active=True).exists():
        messages.error(request, "No active Facebook Page found. Please add and activate a FacebookPage first.")
        return redirect(reverse("admin:marketing_facebookstory_changelist"))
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
    from .models import FacebookPage
    if not FacebookPage.objects.filter(active=True).exists():
        messages.error(request, "No active Facebook Page found. Please add and activate a FacebookPage first.")
        return redirect(reverse("admin:marketing_facebookreel_changelist"))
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
    from .models import FacebookPage
    if not FacebookPage.objects.filter(active=True).exists():
        messages.error(request, "No active Facebook Page found. Please add and activate a FacebookPage first.")
        return redirect(reverse("admin:marketing_bannervideo_changelist"))
    banner = get_object_or_404(BannerVideo, id=banner_id)
    publish_banner_video.delay(banner.id)
    messages.success(request, f"✅ Banner publishing queued: {banner.slug}")
    return redirect(reverse("admin:marketing_bannervideo_changelist"))


@staff_member_required
def launch_ad_now(request, campaign_id):
    from .models import FacebookPage
    if not FacebookPage.objects.filter(active=True).exists():
        messages.error(request, "No active Facebook Page found. Please add and activate a FacebookPage first.")
        return redirect(reverse("admin:marketing_adcampaign_changelist"))
    campaign = get_object_or_404(AdCampaign, id=campaign_id)
    try:
        from .tasks import create_facebook_ad
        create_facebook_ad.delay(campaign.id)
        messages.success(request, f"🎯 Ad campaign queued — starts PAUSED: {campaign.slug}")
    except ImportError:
        messages.error(request, "⚠️ Ad tasks not available. Configure Meta Ad Account first.")
    return redirect(reverse("admin:marketing_adcampaign_changelist"))




@staff_member_required
def diagnose_facebook_page(request, page_id):
    page = get_object_or_404(FacebookPage, id=page_id)
    token = page.access_token
    graph = "https://graph.facebook.com/v25.0"

    # Check IG connection
    try:
        r = requests.get(
            f"{graph}/{page.page_id}",
            params={"fields": "connected_instagram_account,instagram_business_account", "access_token": token},
            timeout=15,
        )
        if r.ok:
            data = r.json()
            if data.get("connected_instagram_account") or data.get("instagram_business_account"):
                messages.success(request, "Instagram is connected to this Facebook Page.")
            else:
                messages.error(request, "No connected Instagram account found for this Page.")
        else:
            messages.error(request, f"Failed to check IG connection: {r.status_code} {r.text}")
    except Exception as exc:
        messages.error(request, f"IG connection check failed: {exc}")

    # Check token permissions if app creds available
    app_id = os.getenv("FACEBOOK_APP_ID") or os.getenv("META_APP_ID") or ""
    app_secret = os.getenv("FACEBOOK_APP_SECRET") or os.getenv("META_APP_SECRET") or ""
    if app_id and app_secret:
        try:
            app_token = f"{app_id}|{app_secret}"
            r = requests.get(
                f"{graph}/debug_token",
                params={"input_token": token, "access_token": app_token},
                timeout=15,
            )
            if r.ok:
                data = r.json().get("data", {})
                perms = set(data.get("scopes", []))
                needed = {
                    "pages_show_list",
                    "pages_read_engagement",
                    "pages_manage_posts",
                }
                missing = sorted(needed - perms)
                if missing:
                    messages.error(request, f"Missing permissions: {', '.join(missing)}")
                else:
                    messages.success(request, "Page token permissions look OK.")
            else:
                messages.error(request, f"Failed to debug token: {r.status_code} {r.text}")
        except Exception as exc:
            messages.error(request, f"Token debug failed: {exc}")
    else:
        messages.warning(
            request,
            "FACEBOOK_APP_ID/SECRET not set; cannot verify token scopes. IG connection check still ran.",
        )

    return redirect(reverse("admin:marketing_facebookpage_changelist"))




'''
def diagnose_facebook_page(request, page_id):
    page = FacebookPage.objects.get(id=page_id)

    from .services.meta_auth_service import MetaAuthService

    result = MetaAuthService.debug_token(
        page.page_access_token,
        settings.FB_APP_ID,
        settings.FB_APP_SECRET
    )

    return JsonResponse(result)
'''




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
