# automobile/services/instagram.py
import os
import time
import tempfile
import requests
from io import BytesIO
from django.conf import settings
import cloudinary.uploader


def _prepare_image_for_instagram(image_url):
    """
    Download image, crop/resize to 4:5 ratio (1080x1350) which Instagram accepts,
    upload to Cloudinary, return the new public URL.
    """
    from PIL import Image

    print(f"IG: Preparing image from {image_url[:80]}")

    r = requests.get(image_url, timeout=15)
    r.raise_for_status()

    img = Image.open(BytesIO(r.content)).convert("RGB")
    orig_w, orig_h = img.size
    print(f"IG: Original image size: {orig_w}x{orig_h}")

    # Target: 4:5 ratio (1080x1350) — safe for Instagram feed
    target_w, target_h = 1080, 1350
    target_ratio = target_w / target_h  # 0.8

    orig_ratio = orig_w / orig_h

    if orig_ratio > target_ratio:
        # Image is too wide — crop sides
        new_w = int(orig_h * target_ratio)
        left = (orig_w - new_w) // 2
        img = img.crop((left, 0, left + new_w, orig_h))
    else:
        # Image is too tall — crop top/bottom
        new_h = int(orig_w / target_ratio)
        top = (orig_h - new_h) // 2
        img = img.crop((0, top, orig_w, top + new_h))

    img = img.resize((target_w, target_h), Image.LANCZOS)

    # Save to temp file
    tmp = tempfile.NamedTemporaryFile(
        delete=False, suffix=".jpg", dir=settings.MEDIA_ROOT
    )
    img.save(tmp.name, "JPEG", quality=90)
    tmp.close()

    print(f"IG: Cropped image saved to {tmp.name}")

    # Upload to Cloudinary to get a public https URL
    upload_result = cloudinary.uploader.upload(
        tmp.name,
        folder="instagram_ready",
        resource_type="image",
    )

    try:
        os.remove(tmp.name)
    except OSError:
        pass

    new_url = upload_result.get("secure_url")
    print(f"IG: Uploaded cropped image: {new_url}")
    return new_url


def publish_instagram(content):
    ig_user_id = settings.INSTAGRAM_BUSINESS_ID
    token = settings.FACEBOOK_ACCESS_TOKEN
    version = settings.FACEBOOK_API_VERSION

    caption = f"{content.fb_post}\n\n{' '.join(content.hashtags)}"

    image_url = (
        content.automobile.image_urls[0]
        if content.automobile.image_urls
        else None
    )

    if not image_url:
        print("IG ERROR: No image URL available")
        return {"error": "No image"}

    if not image_url.startswith("https://"):
        print(f"IG ERROR: Image URL must be https, got: {image_url}")
        return {"error": "Image URL must be https"}

    # Resize and crop image to Instagram-safe ratio
    try:
        image_url = _prepare_image_for_instagram(image_url)
    except Exception as e:
        print(f"IG ERROR: Image preparation failed: {e}")
        return {"error": "image_prep_failed", "detail": str(e)}

    print(f"IG: Creating container with image: {image_url[:80]}")

    # Step 1: Create media container
    container_res = requests.post(
        f"https://graph.facebook.com/{version}/{ig_user_id}/media",
        data={
            "image_url": image_url,
            "caption": caption,
            "access_token": token,
        }
    ).json()

    print(f"IG container response: {container_res}")
    creation_id = container_res.get("id")

    if not creation_id:
        error = container_res.get("error", {})
        print(f"IG ERROR: Container creation failed: {error}")
        return {"error": "container_failed", "detail": error}

    # Step 2: Wait for container to be ready
    time.sleep(3)

    # Step 3: Publish
    publish_res = requests.post(
        f"https://graph.facebook.com/{version}/{ig_user_id}/media_publish",
        data={
            "creation_id": creation_id,
            "access_token": token,
        }
    ).json()

    print(f"IG publish response: {publish_res}")
    ig_post_id = publish_res.get("id")

    if not ig_post_id:
        error = publish_res.get("error", {})
        print(f"IG ERROR: Publish failed: {error}")
        return {"error": "publish_failed", "detail": error}

    # Step 4: Fetch the real permalink
    permalink = ""
    try:
        perm_res = requests.get(
            f"https://graph.facebook.com/{version}/{ig_post_id}",
            params={"fields": "permalink", "access_token": token}
        ).json()
        permalink = perm_res.get("permalink", "")
        print(f"IG permalink: {permalink}")
    except Exception as e:
        print(f"IG: Could not fetch permalink: {e}")

    return {
        "id": ig_post_id,
        "url": permalink,
    }




'''
# 👉 automobile/services/instagram.py
import requests
from django.conf import settings


def publish_instagram(content):
    ig_user_id = settings.INSTAGRAM_BUSINESS_ID
    token = settings.FACEBOOK_ACCESS_TOKEN

    caption = f"{content.fb_post}\n\n{' '.join(content.hashtags)}"

    image_url = (
        content.automobile.image_urls[0]
        if content.automobile.image_urls
        else None
    )

    if not image_url:
        return {"error": "No image"}

    container = requests.post(
        f"https://graph.facebook.com/{settings.FACEBOOK_API_VERSION}/{ig_user_id}/media",
        data={
            "image_url": image_url,
            "caption": caption,
            "access_token": token,
        }
    ).json()

    creation_id = container.get("id")

    if not creation_id:
        return container

    publish = requests.post(
        f"https://graph.facebook.com/{settings.FACEBOOK_API_VERSION}/{ig_user_id}/media_publish",
        data={
            "creation_id": creation_id,
            "access_token": token,
        }
    ).json()

    ig_post_id = publish.get("id")

    if ig_post_id:
        content.ig_post_id = ig_post_id
        # content.ig_post_url = f"https://www.instagram.com/p/{ig_post_id}/"
        # After publish, fetch permalink
        permalink_res = requests.get(
            f"https://graph.facebook.com/{settings.FACEBOOK_API_VERSION}/{ig_post_id}",
            params={"fields": "permalink", "access_token": token}
        ).json()
        content.ig_post_url = permalink_res.get("permalink", "")
        content.save()

    return publish
'''




