# 📁 automobile/services/media_helper.py
import requests
import tempfile

def download_and_compress_image(url):
    r = requests.get(url)
    f = tempfile.NamedTemporaryFile(delete=False, suffix=".jpg")
    f.write(r.content)
    f.close()
    return f.name







'''
import os
import uuid
import requests
from PIL import Image
from django.conf import settings


# =========================
# 📦 FILE VALIDATION
# =========================
def is_valid_file(path):
    """
    Check file exists and < 10MB (Facebook limit safe)
    """
    return (
        path
        and os.path.exists(path)
        and os.path.getsize(path) < 10 * 1024 * 1024
    )


# =========================
# 📸 IMAGE DOWNLOAD + COMPRESS
# =========================
def download_and_compress_image(url):
    filename = os.path.join(settings.MEDIA_ROOT, f"{uuid.uuid4()}.jpg")

    r = requests.get(url, timeout=10)
    with open(filename, "wb") as f:
        f.write(r.content)

    # 🔥 Compress
    img = Image.open(filename)
    img = img.convert("RGB")

    img.save(filename, "JPEG", quality=70, optimize=True)

    print(f"✅ Image ready: {filename} ({os.path.getsize(filename)/1024:.2f} KB)")

    return filename


# =========================
# 🎥 VIDEO VALIDATION / FALLBACK
# =========================
def prepare_video(auto):
    """
    Returns safe video path or None
    """
    path = auto.slideshow_video_url

    if not path:
        print("⚠️ No video found")
        return None

    if not os.path.exists(path):
        print("⚠️ Video path invalid")
        return None

    size_mb = os.path.getsize(path) / (1024 * 1024)

    if size_mb > 10:
        print(f"⚠️ Video too large: {size_mb:.2f}MB → skipping")
        return None

    print(f"✅ Video OK: {size_mb:.2f}MB")

    return path
'''

