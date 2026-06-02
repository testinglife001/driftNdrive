# 📁 marketing/views_oauth.py
import requests
from django.conf import settings
from django.shortcuts import redirect
from django.http import JsonResponse
from .models import FacebookPage

GRAPH = "https://graph.facebook.com/v25.0"


def facebook_login(request):
    redirect_uri = f"{settings.SITE_BASE_URL}/api/marketing/oauth/callback/"

    url = (
        f"https://www.facebook.com/v25.0/dialog/oauth?"
        f"client_id={settings.FACEBOOK_APP_ID}"
        f"&redirect_uri={redirect_uri}"
        f"&scope=pages_show_list,pages_manage_posts,instagram_basic,instagram_content_publish"
    )

    return redirect(url)


def facebook_callback(request):
    code = request.GET.get("code")

    token_res = requests.get(
        f"{GRAPH}/oauth/access_token",
        params={
            "client_id": settings.FACEBOOK_APP_ID,
            "client_secret": settings.FACEBOOK_APP_SECRET,
            "redirect_uri": f"{settings.SITE_BASE_URL}/api/marketing/oauth/callback/",
            "code": code,
        }
    ).json()

    user_token = token_res.get("access_token")

    pages = requests.get(
        f"{GRAPH}/me/accounts",
        params={"access_token": user_token}
    ).json()

    saved = []

    for p in pages.get("data", []):
        page_id = p["id"]
        page_token = p["access_token"]

        ig_id = ""
        ig_res = requests.get(
            f"{GRAPH}/{page_id}",
            params={"fields": "instagram_business_account", "access_token": page_token}
        ).json()

        if "instagram_business_account" in ig_res:
            ig_id = ig_res["instagram_business_account"]["id"]

        obj, _ = FacebookPage.objects.update_or_create(
            page_id=page_id,
            defaults={
                "name": p["name"],
                "page_access_token": page_token,
                "instagram_business_id": ig_id,
                "active": True,
            }
        )

        saved.append(obj.page_id)

    return JsonResponse({"connected_pages": saved})
