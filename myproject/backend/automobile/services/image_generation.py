import os
from io import BytesIO
from django.conf import settings
from PIL import Image, ImageDraw
from common.media_client import MediaClientError, generate_image
from common.media_prompts import (
    automotive_poster_prompt,
    automotive_story_prompt,
    automotive_product_image_prompt,
)


class AutomobileImageService:
    @staticmethod
    def generate_banner(automobile, output_dir: str = "") -> dict:
        output_dir = output_dir or os.path.join(settings.MEDIA_ROOT, "automobile_images")
        os.makedirs(output_dir, exist_ok=True)
        prompt = automotive_poster_prompt(automobile, format_name="square premium banner")
        result = generate_image(
            prompt,
            aspect_ratio="1:1",
            fallback=lambda: AutomobileImageService._local_banner(automobile),
        )
        image_data = result.get("image")
        path = os.path.join(output_dir, f"automobile_{automobile.id}_banner.jpg")
        if image_data:
            image_data.seek(0)
            with open(path, "wb") as fh:
                fh.write(image_data.read())
            result["path"] = path
        return result

    @staticmethod
    def generate_story_image(automobile, output_dir: str = "") -> dict:
        output_dir = output_dir or os.path.join(settings.MEDIA_ROOT, "automobile_images")
        os.makedirs(output_dir, exist_ok=True)
        prompt = automotive_story_prompt(automobile)
        result = generate_image(
            prompt,
            aspect_ratio="9:16",
            fallback=lambda: AutomobileImageService._local_story_image(automobile)
        )
        image_data = result.get("image")
        path = os.path.join(output_dir, f"automobile_{automobile.id}_story.jpg")
        if image_data:
            image_data.seek(0)
            with open(path, "wb") as fh:
                fh.write(image_data.read())
            result["path"] = path
        return result

    @staticmethod
    def generate_product_image(automobile, output_dir: str = "") -> dict:
        output_dir = output_dir or os.path.join(settings.MEDIA_ROOT, "automobile_images")
        os.makedirs(output_dir, exist_ok=True)
        prompt = automotive_product_image_prompt(automobile)
        result = generate_image(
            prompt,
            aspect_ratio="1:1",
            fallback=lambda: AutomobileImageService._local_product_image(automobile)
        )
        image_data = result.get("image")
        path = os.path.join(output_dir, f"automobile_{automobile.id}_product.jpg")
        if image_data:
            image_data.seek(0)
            with open(path, "wb") as fh:
                fh.write(image_data.read())
            result["path"] = path
        return result

    @staticmethod
    def _local_banner(automobile) -> BytesIO:
        image = Image.new("RGB", (1080, 1080), (15, 20, 28))
        draw = ImageDraw.Draw(image)
        draw.rectangle([50, 50, 1030, 1030], outline=(245, 180, 45), width=6)
        title = f"{automobile.year} {automobile.make} {automobile.model}".strip()
        lines = [
            title,
            f"Price: {automobile.price} BDT",
            f"Mileage: {automobile.mileage}",
            f"Fuel: {automobile.fuel_type}",
            f"Transmission: {automobile.transmission}",
            f"Location: {automobile.location}",
        ]
        y = 300
        for line in lines:
            draw.text((90, y), line, fill=(255, 255, 255))
            y += 70
        draw.text((90, 900), "Inbox for inspection and details", fill=(245, 180, 45))
        buffer = BytesIO()
        image.save(buffer, format="JPEG", quality=90)
        buffer.seek(0)
        return buffer

    @staticmethod
    def _local_story_image(automobile) -> BytesIO:
        image = Image.new("RGB", (1080, 1920), (20, 20, 20))
        draw = ImageDraw.Draw(image)
        title = f"{automobile.year} {automobile.make} {automobile.model}".strip()
        draw.text((50, 100), title, fill=(255, 255, 255))
        draw.text((50, 200), f"Price: {automobile.price} BDT", fill=(245, 180, 45))
        draw.text((50, 300), "Swipe up for details!", fill=(255, 255, 255))
        buffer = BytesIO()
        image.save(buffer, format="JPEG", quality=90)
        buffer.seek(0)
        return buffer

    @staticmethod
    def _local_product_image(automobile) -> BytesIO:
        image = Image.new("RGB", (1080, 1080), (240, 240, 240))
        draw = ImageDraw.Draw(image)
        title = f"{automobile.year} {automobile.make} {automobile.model}".strip()
        draw.text((50, 50), title, fill=(0, 0, 0))
        draw.text((50, 150), f"Price: {automobile.price} BDT", fill=(100, 100, 100))
        buffer = BytesIO()
        image.save(buffer, format="JPEG", quality=90)
        buffer.seek(0)
        return buffer
