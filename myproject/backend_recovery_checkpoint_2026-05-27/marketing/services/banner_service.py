# marketing/services/banner_service.py
"""
Banner Image / Animated GIF Generator for Car Earth.

Uses PIL to composite product images with overlay text (price, features, CTA).
Creates animated GIF from multiple frames, uploads to Cloudinary.
Also supports DALL-E 3 to generate a promotional AI image.
"""

import base64
import logging
import os
import textwrap
from io import BytesIO

import openai
import requests
from PIL import Image, ImageDraw, ImageFont

logger = logging.getLogger(__name__)

GRAPH_BASE = "https://graph.facebook.com/v25.0"

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY") or ""
OPENAI_PROMPT_MODEL = os.getenv("OPENAI_PROMPT_MODEL") or "gpt-4o-mini"
OPENAI_IMAGE_MODEL = os.getenv("OPENAI_IMAGE_MODEL") or "dall-e-3"
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY") or ""
GEMINI_IMAGE_MODEL = os.getenv("GEMINI_IMAGE_MODEL") or "gemini-3.1-flash-image-preview"

if OPENAI_API_KEY:
    openai.api_key = OPENAI_API_KEY

# Font resolution order — works on Windows and Linux
FONT_PATHS = [
    "C:\\Windows\\Fonts\\arialbd.ttf",
    "C:\\Windows\\Fonts\\arial.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
]


def _get_font(size: int):
    for path in FONT_PATHS:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                continue
    return ImageFont.load_default()


def _download_image(url: str, size=(1080, 1080)) -> Image.Image | None:
    try:
        r = requests.get(url, timeout=15, stream=True)
        r.raise_for_status()
        img = Image.open(BytesIO(r.content)).convert("RGBA")
        img = img.resize(size, Image.Resampling.LANCZOS)
        return img
    except Exception as e:
        logger.warning("[BannerService] Image download failed (%s): %s", url, e)
        return None


def _draw_multiline(draw, text, x, y, font, fill, max_width: int):
    """Word-wrap text and draw line by line."""
    try:
        avg_char_w = font.getlength("a")
    except Exception:
        avg_char_w = 10
    chars_per_line = max(1, int(max_width / max(avg_char_w, 1)))
    lines = textwrap.wrap(text, width=chars_per_line)
    for line in lines:
        draw.text((x, y), line, font=font, fill=fill)
        try:
            _, _, _, h = font.getbbox(line)
            y += h + 8
        except Exception:
            y += 40
    return y


class BannerVideoService:
    """
    Generates a 4-frame animated GIF banner for a Product.
    Frame 1: Hero image + price overlay
    Frame 2: Features list on dark bg
    Frame 3: Expert review on gradient bg
    Frame 4: CTA red frame
    """

    W, H = 1080, 1080  # Square format — best for Facebook feed + Stories

    @staticmethod
    def _compose_ai_prompt(product) -> str:
        base_prompt = (
            "Create a catchy, eye-catching, scroll-stopping, jaw-dropping, "
            "drop-dead gorgeous marketing prompt for an automotive banner. "
            f"Showcase {product.brand} {product.model_year} {product.name} "
            f"{product.grade or 'premium model'} priced at {product.price}. "
            "Highlight trust, auction-grade certification, and Dhaka readiness."
        )
        if not OPENAI_API_KEY:
            return base_prompt
        try:
            response = openai.ChatCompletion.create(
                model=OPENAI_PROMPT_MODEL,
                messages=[
                    {"role": "system", "content": "You are a marketing creative who crafts prompts for visual storytelling."},
                    {"role": "user", "content": base_prompt},
                ],
                temperature=0.9,
                max_tokens=200,
            )
            choices = getattr(response, "choices", None) or response.get("choices", [])
            if choices:
                message = choices[0].get("message") if isinstance(choices[0], dict) else None
                text = (message.get("content") if message else choices[0].get("text")) or ""
                text = text.strip()
                if text:
                    return text
        except Exception as exc:
            logger.warning("[BannerService] AI prompt creation failed: %s", exc)
        return base_prompt

    @staticmethod
    def _generate_dalle_poster(prompt: str) -> BytesIO | None:
        # Try Gemini image generation first, then fall back to OpenAI.
        poster = BannerVideoService._generate_gemini_poster(prompt)
        if poster:
            return poster
        if not OPENAI_API_KEY:
            return None
        try:
            response = openai.Image.create(
                model=OPENAI_IMAGE_MODEL,
                prompt=prompt,
                size="1024x1024",
                n=1,
            )
            data = response["data"][0]["b64_json"]
            poster_bytes = base64.b64decode(data)
            poster = BytesIO(poster_bytes)
            poster.seek(0)
            return poster
        except Exception as exc:
            logger.warning("[BannerService] AI poster generation failed: %s", exc)
            return None

    @staticmethod
    def _generate_gemini_poster(prompt: str) -> BytesIO | None:
        if not GEMINI_API_KEY:
            return None
        try:
            import google.generativeai as genai
        except Exception as exc:
            logger.warning("[BannerService] Gemini SDK import failed: %s", exc)
            return None
        try:
            genai.configure(api_key=GEMINI_API_KEY)
            model = genai.GenerativeModel(GEMINI_IMAGE_MODEL)
            resp = model.generate_content(prompt)
            data = None

            candidates = getattr(resp, "candidates", None) or []
            for cand in candidates:
                content = getattr(cand, "content", None)
                parts = getattr(content, "parts", None) or []
                for part in parts:
                    inline = getattr(part, "inline_data", None)
                    if inline is None:
                        continue
                    if isinstance(inline, dict):
                        data = inline.get("data")
                    else:
                        data = getattr(inline, "data", None)
                    if data:
                        break
                if data:
                    break

            if not data:
                parts = getattr(resp, "parts", None) or []
                for part in parts:
                    inline = getattr(part, "inline_data", None)
                    if inline is None:
                        continue
                    if isinstance(inline, dict):
                        data = inline.get("data")
                    else:
                        data = getattr(inline, "data", None)
                    if data:
                        break

            if not data:
                logger.warning("[BannerService] Gemini image generation returned no image data")
                return None

            if isinstance(data, str):
                data = base64.b64decode(data)
            if not isinstance(data, (bytes, bytearray)):
                logger.warning("[BannerService] Gemini image data has unexpected type: %s", type(data))
                return None

            poster = BytesIO(bytes(data))
            poster.seek(0)
            return poster
        except Exception as exc:
            logger.warning("[BannerService] Gemini image generation failed: %s", exc)
            return None

    @staticmethod
    def generate_video(product) -> BytesIO | None:
        frames = []

        fn_lg = _get_font(72)
        fn_md = _get_font(48)
        fn_sm = _get_font(34)

        # ── Frame 1: Hero Image ─────────────────────────────────────
        hero_url = product.image_url or ""
        if not hero_url and product.images.exists():
            hero_url = product.images.first().effective_url

        if hero_url:
            hero = _download_image(hero_url, (BannerVideoService.W, BannerVideoService.H))
        else:
            hero = None

        if hero is None:
            hero = Image.new("RGBA", (BannerVideoService.W, BannerVideoService.H), (25, 25, 35, 255))

        # Dark gradient overlay at bottom
        overlay = Image.new("RGBA", hero.size, (0, 0, 0, 0))
        draw_o  = ImageDraw.Draw(overlay)
        for i in range(280):
            alpha = int(210 * (i / 280))
            draw_o.rectangle(
                [0, BannerVideoService.H - 280 + i,
                 BannerVideoService.W, BannerVideoService.H - 280 + i + 1],
                fill=(0, 0, 0, alpha),
            )
        frame1 = Image.alpha_composite(hero, overlay).convert("RGB")

        draw1 = ImageDraw.Draw(frame1)
        title = f"{product.model_year} {product.brand} {product.name} {product.grade}".strip()
        _draw_multiline(draw1, title, 40, BannerVideoService.H - 240, fn_lg, "white", BannerVideoService.W - 80)
        draw1.text((40, BannerVideoService.H - 100), f"৳{product.price} BDT", font=fn_md, fill="#FFD700")
        draw1.text((40, BannerVideoService.H - 50),  "Car Earth  •  Baridhara, Dhaka", font=fn_sm, fill="#E0E0E0")
        # Car Earth branding top-right
        draw1.text((BannerVideoService.W - 260, 30), "🚗 CAR EARTH", font=fn_sm, fill="white")
        frames.append(frame1)

        # ── Frame 2: Features ────────────────────────────────────────
        f2 = Image.new("RGB", (BannerVideoService.W, BannerVideoService.H), (18, 18, 28))
        draw2 = ImageDraw.Draw(f2)
        # Accent strip
        draw2.rectangle([0, 0, 8, BannerVideoService.H], fill="#E63946")
        draw2.text((50, 50), "✨ Key Features", font=fn_lg, fill="#FFD700")
        draw2.line([(50, 140), (BannerVideoService.W - 50, 140)], fill="#444", width=2)

        feats = [ln.strip() for ln in (product.features or "").split("\n") if ln.strip()][:8]
        if not feats:
            feats = ["Direct Japanese Auction Import", "Grade Verified", "Premium Condition"]

        # Also add engine/transmission if available
        if product.engine:
            feats.insert(0, f"Engine: {product.engine}")
        if product.transmission:
            feats.insert(1, f"Transmission: {product.get_transmission_display()}")

        y = 170
        for feat in feats[:9]:
            draw2.text((50, y), f"  ✅  {feat[:55]}", font=fn_sm, fill="white")
            y += 80

        draw2.text((50, BannerVideoService.H - 80), f"📞 01617-063739  |  Car Earth, Baridhara", font=fn_sm, fill="#aaa")
        frames.append(f2)

        # ── Frame 3: Expert Review ───────────────────────────────────
        f3 = Image.new("RGB", (BannerVideoService.W, BannerVideoService.H), (8, 40, 80))
        draw3 = ImageDraw.Draw(f3)
        draw3.rectangle([0, 0, BannerVideoService.W, 130], fill=(0, 30, 70))
        draw3.text((50, 35), "🏆  Expert Opinion", font=fn_lg, fill="white")

        review = product.review_text or (
            f"The {product.name} is one of the finest Japanese imports at Car Earth. "
            f"Its {product.engine} engine delivers exceptional performance. "
            f"With Grade {product.auction_grade} certification, this is a rare verified find. "
            f"Perfect for Dhaka roads. Don't miss it."
        )
        lines = textwrap.wrap(review, width=42)
        y3 = 170
        for line in lines[:10]:
            draw3.text((50, y3), line, font=fn_sm, fill="#E0E8FF")
            y3 += 65

        # Stars
        draw3.text((50, BannerVideoService.H - 160), "⭐⭐⭐⭐⭐  Auction Grade " + (product.auction_grade or ""), font=fn_md, fill="#FFD700")
        draw3.text((50, BannerVideoService.H - 80),  "📞 01617-063739  |  Car Earth, Baridhara", font=fn_sm, fill="#aaa")
        frames.append(f3)

        # ── Frame 4: CTA ─────────────────────────────────────────────
        f4 = Image.new("RGB", (BannerVideoService.W, BannerVideoService.H), (180, 10, 10))
        draw4 = ImageDraw.Draw(f4)
        draw4.rectangle([40, 40, BannerVideoService.W - 40, BannerVideoService.H - 40], outline="white", width=4)

        cy = BannerVideoService.H // 2 - 200
        draw4.text((BannerVideoService.W // 2 - 180, cy),      "🔥 CONTACT US NOW!",    font=fn_lg, fill="white")
        draw4.text((BannerVideoService.W // 2 - 200, cy + 110), "📞 01617-063739",       font=fn_lg, fill="#FFD700")
        draw4.text((BannerVideoService.W // 2 - 200, cy + 210), "📱 01919-930460",       font=fn_lg, fill="#FFD700")
        draw4.text((BannerVideoService.W // 2 - 200, cy + 310), "📍 Baridhara, Dhaka",  font=fn_md, fill="white")
        draw4.text((BannerVideoService.W // 2 - 180, cy + 410), f"৳{product.price} BDT", font=fn_md, fill="#FFD700")
        draw4.text((80, BannerVideoService.H - 90),              "🚗  CAR EARTH — Japan Direct",  font=fn_sm, fill="white")
        frames.append(f4)

        if not frames:
            return None

        # ── Save animated GIF ─────────────────────────────────────────
        output = BytesIO()
        try:
            palette_frames = [f.convert("P", palette=Image.ADAPTIVE, colors=256) for f in frames]
            palette_frames[0].save(
                output, format="GIF", save_all=True,
                append_images=palette_frames[1:],
                duration=3500, loop=0, optimize=True,
            )
        except Exception as e:
            logger.error("[BannerService] GIF save failed: %s — saving static JPEG fallback", e)
            fallback = BytesIO()
            frames[0].save(fallback, format="JPEG", quality=90)
            fallback.seek(0)
            poster = fallback
            return {
                "video": None,
                "poster": poster,
                "prompt": BannerVideoService._compose_ai_prompt(product),
            }

        output.seek(0)
        prompt = BannerVideoService._compose_ai_prompt(product)
        poster = BannerVideoService._generate_dalle_poster(prompt)
        if not poster:
            poster = BannerVideoService.generate_single_banner(product)
        return {
            "video": output,
            "poster": poster,
            "prompt": prompt,
        }

    @staticmethod
    def generate_single_banner(product) -> BytesIO | None:
        """Generate a single high-quality static banner (JPEG)."""
        W, H = 1200, 630  # Facebook link preview ratio
        fn_lg = _get_font(64)
        fn_md = _get_font(42)
        fn_sm = _get_font(30)

        hero_url = product.image_url or ""
        if not hero_url and product.images.exists():
            hero_url = product.images.first().effective_url

        if hero_url:
            img = _download_image(hero_url, (W, H))
        else:
            img = None

        if img is None:
            img = Image.new("RGB", (W, H), (25, 35, 60))

        img = img.convert("RGBA")
        # Right-side dark panel
        panel = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        panel_draw = ImageDraw.Draw(panel)
        panel_draw.rectangle([W // 2, 0, W, H], fill=(10, 10, 25, 210))
        img = Image.alpha_composite(img, panel).convert("RGB")

        draw = ImageDraw.Draw(img)
        x = W // 2 + 30
        title = f"{product.model_year} {product.brand} {product.name}"
        _draw_multiline(draw, title, x, 60, fn_lg, "white", W // 2 - 50)
        if product.grade:
            draw.text((x, 170), f"Grade {product.grade}", font=fn_md, fill="#FFD700")
        draw.text((x, 240), f"৳{product.price} BDT", font=fn_lg, fill="#FFD700")
        draw.text((x, 330), "🏆 Direct Japanese Auction Import", font=fn_sm, fill="#E0E0E0")
        if product.mileage:
            draw.text((x, 385), f"✅ Only {product.mileage} KM", font=fn_sm, fill="white")
        draw.text((x, H - 130), "📞 01617-063739", font=fn_md, fill="white")
        draw.text((x, H - 80),  "Car Earth  •  Baridhara, Dhaka", font=fn_sm, fill="#aaa")
        # Red accent line
        draw.rectangle([W // 2 + 5, 0, W // 2 + 12, H], fill="#E63946")

        output = BytesIO()
        img.save(output, format="JPEG", quality=92, optimize=True)
        output.seek(0)
        return output
