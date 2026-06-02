# 🧱 STEP 8 — MAIN SCRAPER COMMAND (NEW SYSTEM)
# 📁 management/commands/car_assets_scrape.py
from asgiref.sync import sync_to_async
import os
import asyncio
import random

from django.core.management.base import BaseCommand
from django.utils.text import slugify
from django.conf import settings


import aiohttp

from cars.models import CarAssetCategory, CarAsset, CarAssetImage

from cars.services.new_image_search import search_images
from cars.services.new_downloader import download_image
from cars.services.new_storage import hash_file, save_file

from cars.asset_map import ASSET_STRUCTURE


class Command(BaseCommand):
    help = "Scrape car modification assets images"

    def add_arguments(self, parser):
        parser.add_argument("--limit", type=int, default=None)

    def handle(self, *args, **options):
        asyncio.run(self.run(options["limit"]))

    async def run(self, limit):

        api_key = settings.SERPAPI_API_KEY

        items = ASSET_STRUCTURE[:limit] if limit else ASSET_STRUCTURE

        async with aiohttp.ClientSession() as session:

            for category_name, asset_name, asset_type in items:

                slug = slugify(asset_name)

                # CATEGORY
                category, _ = await sync_to_async(
                    CarAssetCategory.objects.get_or_create
                )(name=category_name)

                # ASSET
                asset, _ = await sync_to_async(
                    CarAsset.objects.get_or_create
                )(
                    name=asset_name,
                    slug=slug,
                    category=category,
                    asset_type=asset_type
                )

                # skip if already enough images
                count = await sync_to_async(
                    lambda: asset.images.count()
                )()

                if count >= 2:
                    continue

                query = f"{asset_name} car modification tuning automotive"
                urls = await search_images(session, query, api_key)

                if not urls:
                    continue

                for i, url in enumerate(urls[:5]):

                    await asyncio.sleep(random.uniform(0.5, 1.2))

                    data = await download_image(session, url)
                    if not data:
                        continue

                    file_hash = hash_file(data)

                    exists = await sync_to_async(
                        lambda: CarAssetImage.objects.filter(
                            image_hash=file_hash
                        ).exists()
                    )()

                    if exists:
                        continue

                    file_path = save_file(
                        data,
                        f"car_assets/{slug}",
                        f"{i+1}.jpg"
                    )

                    await sync_to_async(CarAssetImage.objects.create)(
                        asset=asset,
                        image=f"car_assets/{slug}/{i+1}.jpg",
                        source_url=url,
                        image_hash=file_hash
                    )

                print(f"[DONE] {asset_name}")
