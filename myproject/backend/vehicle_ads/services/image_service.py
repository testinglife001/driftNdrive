# # marketing/services/image_service.py
"""
ImageService — AI-powered image metadata + resize/compress pipeline for Car Earth.

What this does for every ProductImage:
  1. Generate SEO title, meta title, meta description, alt text using the rotating AI providers
  2. Download the image from effective_url
  3. Resize to Facebook-optimal dimensions (1080×1080 for feed/story, 1080×1920 for reels)
  4. Compress to target KB (default 300 KB)
  5. Re-upload to Cloudinary and update the ProductImage record

Banner generation:
  - Downloads all product images
  - Creates a collage / banner strip (Pillow)
  - Overlays product name + price + Car Earth branding
  - Uploads to Cloudinary and returns the URL

Requires: pip install Pillow requests cloudinary
"""

import io
import os
import logging
import textwrap
from typing import Optional

import requests
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from django.conf import settings
from common.ai_prompts import AUTOMOTIVE_MARKETING_SYSTEM
from common.media_client import MediaClientError, generate_image
from common.media_prompts import vehicle_ads_banner_prompt

logger = logging.getLogger(__name__)

# ── Dimensions ────────────────────────────────────────────────────────────────
FEED_SIZE    = (1080, 1080)   # Square post / story background
STORY_SIZE   = (1080, 1920)   # Vertical story / reel thumbnail
BANNER_SIZE  = (1080, 1080)   # Banner video frame
DEFAULT_MAX_KB = 300          # Target file size


class ImageService:

    # ─────────────────────────────────────────────────────────────────────────
    # AI METADATA GENERATION
    # ─────────────────────────────────────────────────────────────────────────

    @staticmethod
    def generate_image_metadata(product, view_angle: str = "") -> dict:
        """
        Generate SEO title, meta title, meta description, and alt text for a
        product image using the configured rotating AI providers.

        Returns:
            {
                "title":            "2021 Toyota Harrier Z-Leather – Front View",
                "meta_title":       "Buy 2021 Toyota Harrier in Dhaka | Car Earth",
                "meta_description": "Premium imported 2021 Toyota Harrier ...",
                "alt_text":         "2021 Toyota Harrier Z-Leather Exterior Front View Pearl White"
            }
        """
        from .ai_service import AIService

        view_label = {
            "front":    "Exterior Front View",
            "rear":     "Exterior Rear View",
            "side":     "Side Profile View",
            "interior": "Interior Cabin View",
            "engine":   "Engine Compartment",
            "360cam":   "360° Camera Display",
            "other":    "Detail Shot",
        }.get(view_angle, "Vehicle Photo")

        prompt = f"""You are an SEO expert writing metadata for a Japanese car importer in Dhaka.

Car: {product.model_year} {product.brand} {product.name} {product.grade}
Color: {product.color}
Price: ৳{product.price} BDT
Auction Grade: {product.auction_grade}
Image view: {view_label}
Dealer: Car Earth, Baridhara, Dhaka

Generate metadata. Return ONLY a JSON object — no markdown, no explanation:
{{
  "title": "Descriptive image title (max 60 chars, include year+brand+model+view)",
  "meta_title": "SEO page title (max 60 chars, include 'buy', model, 'Dhaka', 'Car Earth')",
  "meta_description": "SEO meta description (max 155 chars, include price, key feature, location, phone 01617-063739)",
  "alt_text": "Screen-reader alt text (max 125 chars, factual: year brand model grade color view)"
}}"""

        try:
            client = AIService._ai_client()
            resp = client.chat.completions.create(
                model="rotating-ai",
                max_tokens=300,
                temperature=0.4,
                messages=[
                    {"role": "system", "content": AUTOMOTIVE_MARKETING_SYSTEM},
                    {"role": "user", "content": prompt},
                ],
            )
            import json
            raw = resp.choices[0].message.content.strip()
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
            return json.loads(raw.strip())
        except Exception as e:
            logger.warning("[ImageService] Metadata generation failed: %s", e)
            return {
                "title":            f"{product.model_year} {product.brand} {product.name} – {view_label}"[:60],
                "meta_title":       f"Buy {product.brand} {product.name} in Dhaka | Car Earth"[:60],
                "meta_description": f"{product.model_year} {product.brand} {product.name} available at Car Earth Baridhara Dhaka. ৳{product.price}. Call 01617-063739."[:155],
                "alt_text":         f"{product.model_year} {product.brand} {product.name} {product.grade} {product.color} {view_label}"[:125],
            }

    @staticmethod
    def generate_metadata_for_all_images(product) -> int:
        """
        Iterate every ProductImage for a product and fill in missing
        title / meta_title / meta_description / alt_text.
        Returns count of images updated.
        """
        updated = 0
        for img in product.images.all():
            if img.alt_text and img.title and img.meta_description:
                continue  # already filled — skip
            meta = ImageService.generate_image_metadata(product, img.view_angle or "other")
            img.alt_text         = img.alt_text         or meta.get("alt_text", "")
            img.title            = img.title            or meta.get("title", "")
            img.meta_description = img.meta_description or meta.get("meta_description", "")
            # Store meta_title in caption field (no dedicated DB column needed)
            img.caption          = img.caption          or meta.get("meta_title", "")
            img.save(update_fields=["alt_text", "title", "meta_description", "caption"])
            updated += 1
        return updated

    # ─────────────────────────────────────────────────────────────────────────
    # IMAGE DOWNLOAD
    # ─────────────────────────────────────────────────────────────────────────

    @staticmethod
    def _download_image(url: str) -> Optional[Image.Image]:
        """Download an image from a URL and return a PIL Image object."""
        try:
            resp = requests.get(url, timeout=30, headers={"User-Agent": "CarEarth/1.0"})
            resp.raise_for_status()
            return Image.open(io.BytesIO(resp.content)).convert("RGB")
        except Exception as e:
            logger.error("[ImageService] Failed to download image %s: %s", url, e)
            return None

    # ─────────────────────────────────────────────────────────────────────────
    # RESIZE + COMPRESS
    # ─────────────────────────────────────────────────────────────────────────

    @staticmethod
    def resize_and_compress(
        image: Image.Image,
        target_size: tuple = FEED_SIZE,
        max_kb: int = DEFAULT_MAX_KB,
        mode: str = "cover",  # "cover" crops to fill, "contain" letterboxes
    ) -> io.BytesIO:
        """
        Resize a PIL Image to target_size and compress to max_kb.

        mode="cover"   → crop-to-fill (no black bars, Facebook preferred)
        mode="contain" → fit inside with white/black background

        Returns a BytesIO of the final JPEG.
        """
        tw, th = target_size
        ow, oh = image.size

        if mode == "cover":
            # Scale so the shorter side fills the target, then centre-crop
            scale = max(tw / ow, th / oh)
            new_w, new_h = int(ow * scale), int(oh * scale)
            image = image.resize((new_w, new_h), Image.LANCZOS)
            left = (new_w - tw) // 2
            top  = (new_h - th) // 2
            image = image.crop((left, top, left + tw, top + th))
        else:
            # Fit inside, letterbox with white
            scale = min(tw / ow, th / oh)
            new_w, new_h = int(ow * scale), int(oh * scale)
            image = image.resize((new_w, new_h), Image.LANCZOS)
            canvas = Image.new("RGB", (tw, th), (255, 255, 255))
            offset = ((tw - new_w) // 2, (th - new_h) // 2)
            canvas.paste(image, offset)
            image = canvas

        # Iterative JPEG quality reduction to hit the target KB
        quality = 92
        buf = io.BytesIO()
        while quality >= 40:
            buf = io.BytesIO()
            image.save(buf, format="JPEG", quality=quality, optimize=True)
            size_kb = buf.tell() / 1024
            if size_kb <= max_kb:
                break
            quality -= 5

        buf.seek(0)
        return buf

    @staticmethod
    def process_product_image(product_image_obj, target_size: tuple = FEED_SIZE,
                               max_kb: int = DEFAULT_MAX_KB) -> Optional[str]:
        """
        Download, resize, compress and re-upload one ProductImage to Cloudinary.
        Updates the ProductImage.image_url with the new Cloudinary URL.
        Returns the new URL or None on failure.
        """
        import cloudinary.uploader

        url = product_image_obj.effective_url
        if not url:
            logger.warning("[ImageService] ProductImage %s has no URL — skipping", product_image_obj.pk)
            return None

        pil_img = ImageService._download_image(url)
        if not pil_img:
            return None

        buf = ImageService.resize_and_compress(pil_img, target_size=target_size, max_kb=max_kb)

        try:
            result = cloudinary.uploader.upload(
                buf,
                folder="car_earth/products_optimised",
                resource_type="image",
                overwrite=True,
                public_id=f"product_{product_image_obj.product_id}_img_{product_image_obj.pk}",
            )
            new_url = result.get("secure_url", "")
            product_image_obj.image_url = new_url
            product_image_obj.save(update_fields=["image_url"])
            logger.info("[ImageService] Uploaded optimised image: %s", new_url)
            return new_url
        except Exception as e:
            logger.error("[ImageService] Cloudinary upload failed: %s", e)
            return None

    # ─────────────────────────────────────────────────────────────────────────
    # BANNER GENERATION  (multi-image collage)
    # ─────────────────────────────────────────────────────────────────────────

    @staticmethod
    def generate_banner(product, max_kb: int = 400) -> Optional[io.BytesIO]:
        """
        Build a 1080×1080 Facebook banner image from all product images.

        Layout (up to 4 images):
          1 image  → full bleed
          2 images → left|right split
          3 images → top-full | bottom-left | bottom-right
          4 images → 2×2 grid

        Overlays:
          - Blurred dark vignette strip at the bottom
          - Product name + year  (large white bold)
          - Price                (gold/amber)
          - "Car Earth • Baridhara, Dhaka" + phone  (small white)
          - "AUCTION GRADE X" badge (top-right, red)

        Returns a BytesIO JPEG or None on failure.
        """
        W, H = BANNER_SIZE  # 1080 × 1080

        images = [
            img for img in product.images.order_by("order")
            if img.effective_url
        ]
        if not images:
            # No images — make a branded colour card
            pil_images = []
        else:
            pil_images = []
            for img_obj in images[:4]:
                pil = ImageService._download_image(img_obj.effective_url)
                if pil:
                    pil_images.append(pil)

        canvas = Image.new("RGB", (W, H), (15, 15, 20))  # near-black base

        # ── Place car images ─────────────────────────────────────────
        n = len(pil_images)

        def _fit(im: Image.Image, w: int, h: int) -> Image.Image:
            """Cover-crop to exact (w, h)."""
            scale = max(w / im.width, h / im.height)
            nw, nh = int(im.width * scale), int(im.height * scale)
            im = im.resize((nw, nh), Image.LANCZOS)
            left = (nw - w) // 2
            top  = (nh - h) // 2
            return im.crop((left, top, left + w, top + h))

        gap = 6  # px gap between cells

        if n == 0:
            pass  # pure branded card
        elif n == 1:
            canvas.paste(_fit(pil_images[0], W, H), (0, 0))
        elif n == 2:
            hw = (W - gap) // 2
            canvas.paste(_fit(pil_images[0], hw, H), (0, 0))
            canvas.paste(_fit(pil_images[1], hw, H), (hw + gap, 0))
        elif n == 3:
            th = (H - gap) // 2
            bh = H - th - gap
            bw = (W - gap) // 2
            canvas.paste(_fit(pil_images[0], W, th), (0, 0))
            canvas.paste(_fit(pil_images[1], bw, bh), (0, th + gap))
            canvas.paste(_fit(pil_images[2], bw, bh), (bw + gap, th + gap))
        else:  # 4
            hw = (W - gap) // 2
            hh = (H - gap) // 2
            canvas.paste(_fit(pil_images[0], hw, hh), (0, 0))
            canvas.paste(_fit(pil_images[1], hw, hh), (hw + gap, 0))
            canvas.paste(_fit(pil_images[2], hw, hh), (0, hh + gap))
            canvas.paste(_fit(pil_images[3], hw, hh), (hw + gap, hh + gap))

        # ── Bottom overlay strip ──────────────────────────────────────
        overlay_h = 320
        overlay = Image.new("RGBA", (W, overlay_h), (0, 0, 0, 0))
        draw_ov  = ImageDraw.Draw(overlay)
        for y in range(overlay_h):
            alpha = int(220 * (y / overlay_h))  # gradient top→bottom
            draw_ov.line([(0, y), (W, y)], fill=(0, 0, 0, alpha))
        canvas = canvas.convert("RGBA")
        canvas.paste(overlay, (0, H - overlay_h), overlay)
        canvas = canvas.convert("RGB")

        draw = ImageDraw.Draw(canvas)

        # ── Load fonts (fallback to default if custom fonts not installed) ──
        def _font(size: int, bold: bool = False):
            font_paths = [
                "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else
                "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
                "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else
                "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
                "/System/Library/Fonts/Helvetica.ttc",
            ]
            for fp in font_paths:
                if os.path.exists(fp):
                    try:
                        return ImageFont.truetype(fp, size)
                    except Exception:
                        pass
            return ImageFont.load_default()

        GOLD   = (255, 200, 40)
        WHITE  = (255, 255, 255)
        RED    = (220, 30, 30)
        SHADOW = (0, 0, 0, 180)

        pad   = 44
        y_cur = H - overlay_h + 28

        # ── Car name line ─────────────────────────────────────────────
        car_name = f"{product.model_year} {product.brand} {product.name}"
        if product.grade:
            car_name += f"  {product.grade}"
        font_big  = _font(62, bold=True)
        # text shadow
        draw.text((pad + 3, y_cur + 3), car_name, font=font_big, fill=(0, 0, 0, 160) if hasattr(SHADOW, '__len__') else (0,0,0))
        draw.text((pad, y_cur), car_name, font=font_big, fill=WHITE)
        y_cur += 74

        # ── Price line ────────────────────────────────────────────────
        price_line = f"৳ {product.price}  BDT"
        font_price = _font(54, bold=True)
        draw.text((pad + 2, y_cur + 2), price_line, font=font_price, fill=(0, 0, 0))
        draw.text((pad, y_cur), price_line, font=font_price, fill=GOLD)
        y_cur += 66

        # ── Spec pill row ─────────────────────────────────────────────
        specs = []
        if product.mileage:
            specs.append(f"🔢 {product.mileage} KM")
        if product.engine:
            specs.append(f"⚙️ {product.engine}")
        if product.fuel_type:
            specs.append(f"⛽ {product.get_fuel_type_display()}")
        spec_line = "   ·   ".join(specs[:3])
        if spec_line:
            font_spec = _font(34)
            draw.text((pad, y_cur), spec_line, font=font_spec, fill=(210, 210, 210))
            y_cur += 46

        # ── Footer line ───────────────────────────────────────────────
        footer = "Car Earth · Baridhara, Dhaka   📞 01617-063739"
        font_footer = _font(30)
        draw.text((pad, y_cur), footer, font=font_footer, fill=(180, 180, 180))

        # ── Auction Grade badge (top-right) ───────────────────────────
        if product.auction_grade:
            badge_text = f"GRADE  {product.auction_grade}"
            font_badge = _font(28, bold=True)
            bx, by = W - 210, 30
            draw.rounded_rectangle([bx - 10, by - 8, bx + 190, by + 42], radius=8, fill=RED)
            draw.text((bx, by), badge_text, font=font_badge, fill=WHITE)

        # ── Car Earth logo text (top-left) ────────────────────────────
        font_logo = _font(32, bold=True)
        draw.text((pad, 34), "CAR EARTH", font=font_logo, fill=GOLD)

        # ── Compress to target KB ─────────────────────────────────────
        quality = 90
        buf = io.BytesIO()
        while quality >= 50:
            buf = io.BytesIO()
            canvas.save(buf, format="JPEG", quality=quality, optimize=True)
            if buf.tell() / 1024 <= max_kb:
                break
            quality -= 5
        buf.seek(0)
        return buf

    @staticmethod
    def generate_media_banner(product, max_kb: int = 400) -> Optional[io.BytesIO]:
        """
        Generate a square ad banner through shared media rotation, then fall back
        to the existing local PIL collage when external providers are unavailable.
        """
        prompt = vehicle_ads_banner_prompt(product)

        try:
            result = generate_image(
                prompt,
                aspect_ratio="1:1",
                fallback=lambda: ImageService.generate_banner(product, max_kb=max_kb),
            )
            image = result.get("image")
            if image:
                return image
        except MediaClientError as exc:
            logger.warning("[ImageService] Media banner generation failed: %s", exc)

        return ImageService.generate_banner(product, max_kb=max_kb)

    @staticmethod
    def upload_banner(product, max_kb: int = 400) -> Optional[str]:
        """
        Generate a banner for product, upload to Cloudinary, return secure_url.
        """
        import cloudinary.uploader
        buf = ImageService.generate_media_banner(product, max_kb=max_kb)
        if not buf:
            return None
        try:
            result = cloudinary.uploader.upload(
                buf,
                folder="car_earth/banners",
                resource_type="image",
                public_id=f"banner_{product.pk}",
                overwrite=True,
            )
            return result.get("secure_url", "")
        except Exception as e:
            logger.error("[ImageService] Banner upload failed: %s", e)
            return None
