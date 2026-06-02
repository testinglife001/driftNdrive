# automobile/services/thumbnail.py
from PIL import Image, ImageDraw, ImageFont
import os
import requests
from django.conf import settings


def generate_thumbnail(auto):
    if not auto.image_urls:
        return None

    img_url = auto.image_urls[0]
    img_path = os.path.join(settings.MEDIA_ROOT, f"thumb_src_{auto.id}.jpg")

    r = requests.get(img_url, timeout=10)
    with open(img_path, "wb") as f:
        f.write(r.content)

    img = Image.open(img_path).resize((1280, 720))
    draw = ImageDraw.Draw(img)

    text = auto.title[:40]

    try:
        font = ImageFont.truetype("arial.ttf", 60)
    except Exception:
        font = ImageFont.load_default()

    draw.rectangle([(0, 580), (1280, 720)], fill=(0, 0, 0))
    draw.text((50, 600), text, font=font, fill=(255, 255, 255))

    output = os.path.join(settings.MEDIA_ROOT, f"thumbnail_{auto.id}.jpg")
    img.save(output)

    return output








'''
# 👉 automobile/services/thumbnail.py
from PIL import Image, ImageDraw, ImageFont
import os
import requests
from django.conf import settings


def generate_thumbnail(auto):
    if not auto.images:
        return None

    img_url = auto.images[0]
    img_path = os.path.join(settings.MEDIA_ROOT, f"thumb_src_{auto.id}.jpg")

    r = requests.get(img_url)
    with open(img_path, "wb") as f:
        f.write(r.content)

    img = Image.open(img_path).resize((1280, 720))

    draw = ImageDraw.Draw(img)

    text = auto.title[:40]

    try:
        font = ImageFont.truetype("arial.ttf", 60)
    except:
        font = ImageFont.load_default()

    draw.rectangle([(0, 500), (1280, 720)], fill=(0, 0, 0))
    draw.text((50, 520), text, font=font, fill=(255, 255, 255))

    output = os.path.join(settings.MEDIA_ROOT, f"thumbnail_{auto.id}.jpg")
    img.save(output)

    return output
'''


