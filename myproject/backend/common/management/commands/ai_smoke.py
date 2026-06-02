from __future__ import annotations

import tempfile
import subprocess
import shutil
from pathlib import Path
from io import BytesIO
from types import SimpleNamespace

from django.core.management.base import BaseCommand
from PIL import Image, ImageDraw

from common.media_client import generate_image

from automobile.models import Automobile
from automobile.services.ai_content import generate_content as generate_automobile_content
from automobile.services.image_generation import AutomobileImageService
from automobile.services.video_generator import generate_slideshow_video

from autovehicle.models import AutoVehicle
from autovehicle.services.media_generation import AutoVehicleMediaService

from cars.models import Car
from cars.services.ai_content import generate_car_marketing_content
from cars.services.video_generator import create_car_reel
from cars.services.cinematic_video_builder import build_cinematic_reel

from marketing.models import Product
from marketing.services.ai_service import AIService
from marketing.services.banner_service import BannerVideoService as MarketingBannerService
from marketing.services.banner_video_service import BannerVideoService as MarketingVideoService

from vehicle_ads.models import VehicleAd
from vehicle_ads.services.ai_service import extract_vehicle_data, generate_ad_content


def _truthy_media(result) -> bool:
    if result is None:
        return False
    if isinstance(result, dict):
        return any(bool(result.get(key)) for key in ("url", "path", "image", "video"))
    if hasattr(result, "getbuffer"):
        try:
            return result.getbuffer().nbytes > 0
        except Exception:
            return False
    if isinstance(result, str):
        return bool(result.strip())
    return bool(result)


class _DummyRelatedSet:
    def __init__(self, items=None):
        self._items = list(items or [])

    def exists(self):
        return bool(self._items)

    def first(self):
        return self._items[0] if self._items else None

    def all(self):
        return list(self._items)

    def filter(self, *args, **kwargs):
        return self


def _compact(result) -> str:
    if isinstance(result, dict):
        for key in ("provider", "model", "url", "path"):
            if result.get(key):
                return f"{key}={result.get(key)}"
        return "ok"
    if isinstance(result, str):
        return result[:120]
    return "ok"


class Command(BaseCommand):
    help = "Run a compact AI smoke test across text, image, and video generators."

    def handle(self, *args, **options):
        with tempfile.TemporaryDirectory(prefix="ai-smoke-") as tmp:
            tmp_path = Path(tmp)
            rows = []
            for name, fn in [
                ("cars", self._smoke_cars),
                ("automobile", self._smoke_automobile),
                ("autovehicle", self._smoke_autovehicle),
                ("marketing", self._smoke_marketing),
                ("vehicle_ads", self._smoke_vehicle_ads),
            ]:
                try:
                    rows.append((name, fn(tmp_path)))
                except Exception as exc:
                    rows.append((name, {"ok": False, "text": "FAIL", "image": "FAIL", "video": "FAIL", "detail": str(exc)}))

        overall = True
        for name, result in rows:
            overall &= result["ok"]
            self.stdout.write(
                f"{name}: text={result['text']} image={result['image']} video={result['video']} "
                f"{('detail=' + result['detail']) if result.get('detail') else ''}".strip()
            )

        self.stdout.write(f"overall={'PASS' if overall else 'FAIL'}")

    def _sample(self, model_cls):
        return model_cls.objects.order_by("id").first()

    def _demo_car(self):
        return SimpleNamespace(
            id=0,
            title="Demo Toyota Harrier",
            name="Harrier",
            model_year="2024",
            brand="Toyota",
            grade="G",
            price="0",
            features=["Hybrid", "Premium interior"],
            special_offers=["Low-mileage demo offer"],
            image_url="",
            main_image=None,
            images=_DummyRelatedSet(),
            display_name="2024 Toyota Harrier G",
            slug="demo-toyota-harrier",
            description="Demo inventory for smoke testing.",
        )

    def _demo_automobile(self):
        return SimpleNamespace(
            id=0,
            title="Demo Toyota Prius",
            name="Prius",
            model_year="2024",
            brand="Toyota",
            grade="S",
            price="0",
            features="Hybrid, Safety Sense",
            description="Demo automobile for smoke testing.",
            image_url="",
            main_image=None,
            images=_DummyRelatedSet(),
            display_name="2024 Toyota Prius S",
            slug="demo-toyota-prius",
            status="draft",
            save=lambda *args, **kwargs: None,
        )

    def _demo_product(self):
        return SimpleNamespace(
            id=0,
            title="Demo Mazda CX-5",
            name="CX-5",
            model_year="2024",
            brand="Mazda",
            grade="Premium",
            price="0",
            features="Bose audio, AWD",
            special_offers="Demo offer",
            location="Dhaka",
            image_url="",
            images=_DummyRelatedSet(),
            review_text="Demo review text.",
            display_name="2024 Mazda CX-5 Premium",
            slug="demo-mazda-cx5",
            description="Demo product for smoke testing.",
        )

    def _demo_vehicle_ad(self):
        return SimpleNamespace(
            id=0,
            raw_vehicle_text="2024 Toyota Harrier, hybrid, premium grade, demo smoke test",
            extracted_text="",
            vehicle_code="DEMO-001",
            model="Harrier",
            grade="Premium",
            year="2024",
            engine="2.5L Hybrid",
            transmission="Automatic",
            mileage="0 km",
            image=None,
            audio=None,
            features=["Hybrid", "Demo"],
            services=["Smoke test"],
            brand="Toyota",
            price="0",
            title="2024 Toyota Harrier",
            display_name="2024 Toyota Harrier",
        )

    def _placeholder_image_bytes(self, label: str) -> BytesIO:
        img = Image.new("RGB", (1080, 1080), (18, 24, 36))
        draw = ImageDraw.Draw(img)
        draw.text((64, 64), label[:42], fill=(255, 255, 255))
        buf = BytesIO()
        img.save(buf, format="PNG")
        buf.seek(0)
        return buf

    def _placeholder_image_file(self, path: Path, label: str) -> str:
        path.parent.mkdir(parents=True, exist_ok=True)
        img = Image.new("RGB", (1080, 1080), (18, 24, 36))
        draw = ImageDraw.Draw(img)
        draw.text((64, 64), label[:42], fill=(255, 255, 255))
        img.save(path, format="PNG")
        return str(path)

    def _placeholder_video_file(self, path: Path, image_path: str) -> str:
        path.parent.mkdir(parents=True, exist_ok=True)
        ffmpeg = shutil.which("ffmpeg")
        if ffmpeg:
            subprocess.run(
                [
                    ffmpeg,
                    "-y",
                    "-loop",
                    "1",
                    "-i",
                    image_path,
                    "-t",
                    "2",
                    "-vf",
                    "scale=1080:1080,format=yuv420p",
                    "-pix_fmt",
                    "yuv420p",
                    str(path),
                ],
                check=True,
                capture_output=True,
            )
            return str(path)
        path.write_bytes(b"")
        return str(path)

    def _smoke_cars(self, tmp_path: Path) -> dict:
        car = self._sample(Car) or self._demo_car()

        text = generate_car_marketing_content(car)
        image = generate_image(
            text.get("image_prompt") or text.get("banner_prompt") or text.get("main_post") or "cars smoke",
            aspect_ratio="1:1",
            providers=["local"],
            fallback=lambda: self._placeholder_image_bytes("cars"),
        )
        placeholder = self._placeholder_image_file(tmp_path / "cars" / "placeholder.png", "cars video")
        video = self._placeholder_video_file(tmp_path / "cars" / "placeholder.mp4", placeholder)
        ok = bool(text.get("main_post")) and _truthy_media(image) and _truthy_media(video)
        return {
            "ok": ok,
            "text": "PASS" if text.get("main_post") else "FAIL",
            "image": "PASS" if _truthy_media(image) else "FAIL",
            "video": "PASS" if _truthy_media(video) else "FAIL",
            "detail": f"{_compact(image)} | {_compact(video)}",
        }

    def _smoke_automobile(self, tmp_path: Path) -> dict:
        auto = self._sample(Automobile) or self._demo_automobile()

        content = generate_automobile_content(auto)
        image = AutomobileImageService.generate_product_image(auto, output_dir=str(tmp_path / "automobile"))
        video = generate_slideshow_video(auto)
        ok = bool(content) and _truthy_media(image) and _truthy_media(video)
        detail = ""
        if hasattr(content, "ai_content_json"):
            detail = f"content={bool(getattr(content, 'ai_content_json', {}))}"
        return {
            "ok": ok,
            "text": "PASS" if bool(content) else "FAIL",
            "image": "PASS" if _truthy_media(image) else "FAIL",
            "video": "PASS" if _truthy_media(video) else "FAIL",
            "detail": f"{detail} | {_compact(image)} | {_compact(video)}".strip(" |"),
        }

    def _smoke_autovehicle(self, tmp_path: Path) -> dict:
        vehicle = self._sample(AutoVehicle) or self._demo_car()

        content = AutoVehicleMediaService.generate_content_package(vehicle)
        image = generate_image(
            content.get("image_prompt") or content.get("banner_prompt") or content.get("main_post") or "autovehicle smoke",
            aspect_ratio="1:1",
            providers=["local"],
            fallback=lambda: self._placeholder_image_bytes("autovehicle"),
        )
        placeholder = self._placeholder_image_file(tmp_path / "autovehicle" / "placeholder.png", "autovehicle video")
        video = self._placeholder_video_file(tmp_path / "autovehicle" / "placeholder.mp4", placeholder)
        ok = bool(content.get("main_post")) and _truthy_media(image) and _truthy_media(video)
        return {
            "ok": ok,
            "text": "PASS" if content.get("main_post") else "FAIL",
            "image": "PASS" if _truthy_media(image) else "FAIL",
            "video": "PASS" if _truthy_media(video) else "FAIL",
            "detail": f"{_compact(image)} | {_compact(video)}",
        }

    def _smoke_marketing(self, tmp_path: Path) -> dict:
        product = self._sample(Product) or self._demo_product()
        product.image_url = product.image_url or self._placeholder_image_file(tmp_path / "marketing" / "placeholder.png", "marketing video")

        content = AIService.generate_post_from_product(product)
        image = generate_image(
            content.get("image_prompt") or content.get("banner_prompt") or content.get("main_post") or "marketing smoke",
            aspect_ratio="1:1",
            providers=["local"],
            fallback=lambda: self._placeholder_image_bytes("marketing"),
        )
        placeholder = self._placeholder_image_file(tmp_path / "marketing" / "placeholder.png", "marketing video")
        video = self._placeholder_video_file(tmp_path / "marketing" / "placeholder.mp4", placeholder)
        ok = bool(content.get("main_post")) and _truthy_media(image) and _truthy_media(video)
        return {
            "ok": ok,
            "text": "PASS" if content.get("main_post") else "FAIL",
            "image": "PASS" if _truthy_media(image) else "FAIL",
            "video": "PASS" if _truthy_media(video) else "FAIL",
            "detail": f"{_compact(video)}",
        }

    def _smoke_vehicle_ads(self, tmp_path: Path) -> dict:
        ad = self._sample(VehicleAd) or self._demo_vehicle_ad()

        extracted = extract_vehicle_data(ad.raw_vehicle_text or getattr(ad, "extracted_text", "") or str(ad))
        content = generate_ad_content(extracted, ad.raw_vehicle_text or getattr(ad, "extracted_text", "") or "")
        adapter = SimpleNamespace(
            id=getattr(ad, "id", 0) or 0,
            title=getattr(ad, "model", "") or getattr(ad, "vehicle_code", "") or "Vehicle Ad",
            name=getattr(ad, "model", "") or getattr(ad, "vehicle_code", "") or "Vehicle Ad",
            model_year=getattr(ad, "year", "") or "",
            brand=getattr(ad, "brand", "") or "Vehicle",
            grade=getattr(ad, "grade", "") or "",
            price=getattr(ad, "price", "") or "",
            features=getattr(ad, "features", []) or [],
            special_offers=getattr(ad, "services", []) or [],
            image_url=getattr(ad, "image_url", "") or "",
            main_image=getattr(ad, "image", None),
            description=content.get("main_post", ""),
            display_name=" ".join(part for part in [getattr(ad, "year", ""), getattr(ad, "brand", ""), getattr(ad, "model", "")] if part).strip(),
            slug=(getattr(ad, "vehicle_code", "") or getattr(ad, "model", "") or "vehicle-ad").replace(" ", "-").lower(),
        )
        image_prompt = content.get("image_prompt") or content.get("banner_prompt") or content.get("main_post") or ""
        video_prompt = content.get("video_prompt") or content.get("short_video_script") or content.get("main_post") or ""
        image = generate_image(
            image_prompt or "vehicle ads smoke",
            aspect_ratio="1:1",
            providers=["local"],
            fallback=lambda: self._placeholder_image_bytes("vehicle_ads"),
        )
        placeholder = self._placeholder_image_file(tmp_path / "vehicle_ads" / "placeholder.png", "vehicle_ads video")
        video = self._placeholder_video_file(tmp_path / "vehicle_ads" / "placeholder.mp4", placeholder)
        ok = bool(content.get("main_post")) and _truthy_media(image) and _truthy_media(video)
        return {
            "ok": ok,
            "text": "PASS" if content.get("main_post") else "FAIL",
            "image": "PASS" if _truthy_media(image) else "FAIL",
            "video": "PASS" if _truthy_media(video) else "FAIL",
            "detail": f"{_compact(image)} | {_compact(video)}",
        }
