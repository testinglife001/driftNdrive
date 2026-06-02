# automobile/services/facebook.py
import requests
from django.conf import settings


def post_to_facebook(content):
    version = settings.FACEBOOK_API_VERSION
    page_id = settings.FACEBOOK_PAGE_ID
    token = settings.FACEBOOK_ACCESS_TOKEN

    url = f"https://graph.facebook.com/{version}/{page_id}/photos"

    caption = f"{content.fb_post}\n\n{' '.join(content.hashtags)}"

    image_url = (
        content.automobile.image_urls[0]
        if content.automobile.image_urls
        else None
    )

    if not image_url:
        print("FB ERROR: No image URL available")
        return {"error": "No image"}

    res = requests.post(url, data={
        "url": image_url,
        "caption": caption,
        "access_token": token,
    }).json()

    print(f"FB response: {res}")

    # /photos returns both "id" (photo object) and "post_id" (feed post)
    # post_id is what you want for the feed post URL
    post_id = res.get("post_id") or res.get("id", "")

    post_url = ""
    if post_id:
        post_url = f"https://www.facebook.com/{page_id}/posts/{post_id}"

    return {
        "id": post_id,
        "url": post_url,
        "raw": res,
    }








'''
# 👉 automobile/services/facebook.py
import requests
from django.conf import settings


def post_to_facebook(content):
    url = f"https://graph.facebook.com/{settings.FACEBOOK_API_VERSION}/{settings.FACEBOOK_PAGE_ID}/photos"

    caption = f"{content.fb_post}\n\n{' '.join(content.hashtags)}"

    image_url = (
        content.automobile.image_urls[0]
        if content.automobile.image_urls
        else None
    )

    if not image_url:
        return {"error": "No image"}

    res = requests.post(url, data={
        "url": image_url,
        "caption": caption,
        "access_token": settings.FACEBOOK_ACCESS_TOKEN
    }).json()

    post_id = res.get("post_id") or res.get("id")

    if post_id:
        content.fb_post_id = post_id
        # content.fb_post_url = f"https://www.facebook.com/{post_id}"
        content.fb_post_url = f"https://www.facebook.com/{settings.FACEBOOK_PAGE_ID}/posts/{post_id}"
        content.save()

    return res
'''

