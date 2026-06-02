from asgiref.sync import sync_to_async
import os
import asyncio
import random
import hashlib

import aiohttp
from django.core.management.base import BaseCommand
from django.utils.text import slugify
from django.conf import settings


from cars.models import CarPart, CarPartImage
from cars.services.image_search import search_images
from cars.services.downloader import download_image


MEDIA_ROOT = settings.MEDIA_ROOT
BASE_DIR = os.path.join(MEDIA_ROOT, "car_parts")



CAR_PARTS = [
    "ECU remap profile badge",
    "Turbocharger kit",
    "Supercharger kit",
    "Cold air intake",
    "Performance air filter",
    "Downpipe",
    "Cat-back exhaust",
    "Exhaust muffler",
    "Exhaust tip",
    "Headers",
    "Gearbox short-shifter",
    "Performance clutch",
    "Flywheel",
    "LSD differential",
    "Full body kit",
    "Fender flare",
    "Spoiler (ducktail)",
    "GT wing spoiler",
    "Roof spoiler",
    "Hood scoop",
    "Hood vents",
    "Chrome delete kit",
    "Metallic paint finish",
    "Matte paint finish",
    "Pearl paint finish",
    "Fade gradient paint",
    "Candy color paint",
    "Racing stripes",
    "Door graphics",
    "Roof wrap",
    "Full vinyl wrap",
    "Window banner sticker",
    "Windshield sticker set",
    "Body decals pack",
    "Multi-spoke rim",
    "Mesh rim",
    "Deep-dish rim",
    "5-spoke sport rim",
    "Forged rim",
    "Chrome rim",
    "Wheel center cap",
    "Low-profile tire",
    "Performance tire",
    "All-terrain tire",
    "Wheel spacer",
    "Camber setup",
    "Lug nut set colored",
    "Air suspension strut",
    "Strut tower brace",
    "Sway bar",
    "Chassis brace",
    "Reverse camera module",
    "Dashcam",
    "GPS tracker module",
    "Racing bucket seat",
    "Steering wheel sport",
    "Gear knob",
    "Projector headlight",
    "LED DRL headlight",
    "Fog light set",
    "Sequential taillight",
    "Underglow kit",
]



def sha256_file(content: bytes):
    return hashlib.sha256(content).hexdigest()


def safe_mkdir(path):
    os.makedirs(path, exist_ok=True)


# -----------------------------
# PROCESS SINGLE PART (FIXED)
# -----------------------------
async def process_part(session, part_name, api_key=None):

    slug = slugify(part_name)
    folder = os.path.join(BASE_DIR, slug)
    safe_mkdir(folder)

    # 1. SAFE ORM CALL
    car_part, _ = await sync_to_async(CarPart.objects.get_or_create)(
        name=part_name,
        slug=slug
    )

    # 2. COUNT CHECK (SAFE)
    count = await sync_to_async(
        lambda: CarPartImage.objects.filter(car_part=car_part).count()
    )()

    if count >= 2:
        print(f"[SKIP] {part_name}")
        return
    
    # exists = await sync_to_async(
    #    lambda: CarPartImage.objects.filter(car_part=car_part).count()
    # )()

    # 3. IMAGE SEARCH
    query = f"{part_name} car performance automotive"
    image_urls = await search_images(session, query, api_key)

    if not image_urls:
        print(f"[NO IMAGES] {part_name}")
        return

    saved = 0

    # 4. DOWNLOAD LOOP
    for i, url in enumerate(image_urls[:5]):

        await asyncio.sleep(random.uniform(0.5, 1.5))

        img_data = await download_image(session, url)
        if not img_data:
            continue

        file_hash = sha256_file(img_data)

        # 5. DUPLICATE CHECK (SAFE)
        exists = await sync_to_async(
            lambda: CarPartImage.objects.filter(image_hash=file_hash).exists()
        )()

        if exists:
            continue

        file_path = os.path.join(folder, f"{i+1}.jpg")

        with open(file_path, "wb") as f:
            f.write(img_data)

        # 6. SAVE TO DB (SAFE)
        await sync_to_async(CarPartImage.objects.create)(
            car_part=car_part,
            image=os.path.relpath(file_path, MEDIA_ROOT),
            source_url=url,
            image_hash=file_hash
        )

        saved += 1

    print(f"[DONE] {part_name} -> {saved} images saved")


# -----------------------------
# DJANGO COMMAND
# -----------------------------
class Command(BaseCommand):
    help = "Scrape car part images"

    def add_arguments(self, parser):
        parser.add_argument("--limit", type=int, default=None)

    def handle(self, *args, **options):
        asyncio.run(self.run(options["limit"]))

    async def run(self, limit):
        api_key = settings.SERPAPI_API_KEY

        parts = CAR_PARTS[:limit] if limit else CAR_PARTS

        async with aiohttp.ClientSession() as session:
            for part in parts:
                await process_part(session, part, api_key)
