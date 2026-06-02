# marketing/services/banner_video_service.py
import logging
import requests
from io import BytesIO
from PIL import Image, ImageDraw, ImageFont
import os
from django.conf import settings

logger = logging.getLogger(__name__)

class BannerVideoService:
    """
    Generates a 'Banner Video' (animated GIF/Slideshow) for a Product.
    Includes product details and AI review/expert opinion frames.
    """

    @staticmethod
    def generate_video(product):
        """
        Creates an animated GIF as a 'video' substitute.
        Frames:
        1. Main Image + Title + Price
        2. Features List
        3. Review / Expert Opinion
        4. CTA / Contact
        """
        frames = []
        width, height = 1080, 1080  # Square for social media
        
        # Try to load a font
        try:
            # Common paths for Windows/Linux
            font_paths = [
                "C:\\Windows\\Fonts\\arialbd.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
                os.path.join(settings.BASE_DIR, "static/fonts/ArialBold.ttf")
            ]
            font_path = next((p for p in font_paths if os.path.exists(p)), None)
            if font_path:
                font_lg = ImageFont.truetype(font_path, 80)
                font_md = ImageFont.truetype(font_path, 50)
                font_sm = ImageFont.truetype(font_path, 35)
            else:
                font_lg = font_md = font_sm = ImageFont.load_default()
        except Exception:
            font_lg = font_md = font_sm = ImageFont.load_default()

        # Frame 1: Hero Image + Price
        try:
            hero_url = product.image_url or (product.images.first().effective_url if product.images.exists() else None)
            if hero_url:
                resp = requests.get(hero_url, timeout=10)
                img = Image.open(BytesIO(resp.content)).convert("RGB")
                img = img.resize((width, height), Image.Resampling.LANCZOS)
                
                draw = ImageDraw.Draw(img)
                # Semi-transparent overlay at bottom
                draw.rectangle([0, height-250, width, height], fill=(0, 0, 0, 180))
                draw.text((50, height-220), f"{product.model_year} {product.brand} {product.name}", font=font_lg, fill="white")
                draw.text((50, height-120), f"Price: ৳{product.price}", font=font_md, fill="yellow")
                frames.append(img)
        except Exception as e:
            logger.error(f"Error generating frame 1: {e}")

        # Frame 2: Features
        bg2 = Image.new("RGB", (width, height), color=(20, 20, 20))
        draw2 = ImageDraw.Draw(bg2)
        draw2.text((50, 50), "Key Features", font=font_lg, fill="yellow")
        
        features = product.features.split("\n")[:8] if product.features else ["Premium Quality", "Japanese Import", "Excellent Condition"]
        for i, feat in enumerate(features):
            draw2.text((80, 180 + i*80), f"• {feat.strip()}", font=font_md, fill="white")
        frames.append(bg2)

        # Frame 3: Review / Expert Opinion
        bg3 = Image.new("RGB", (width, height), color=(0, 50, 100)) # Blueish
        draw3 = ImageDraw.Draw(bg3)
        draw3.text((50, 50), "Expert Opinion", font=font_lg, fill="white")
        
        review = product.review_text or "Highly recommended for families seeking comfort and reliability. A top-tier choice in its segment."
        # Simple text wrapping
        import textwrap
        lines = textwrap.wrap(review, width=35)
        for i, line in enumerate(lines[:10]):
            draw3.text((80, 180 + i*70), line, font=font_md, fill="white")
        frames.append(bg3)

        # Frame 4: Final CTA
        bg4 = Image.new("RGB", (width, height), color=(200, 0, 0)) # Red
        draw4 = ImageDraw.Draw(bg4)
        draw4.text((width//2 - 250, height//2 - 150), "CONTACT US", font=font_lg, fill="white")
        draw4.text((width//2 - 350, height//2), "01617-063739", font=font_lg, fill="yellow")
        draw4.text((width//2 - 300, height//2 + 150), "Baridhara, Dhaka", font=font_md, fill="white")
        frames.append(bg4)

        if not frames:
            return None

        # Save as animated GIF
        output = BytesIO()
        frames[0].save(
            output, 
            format="GIF", 
            save_all=True, 
            append_images=frames[1:], 
            duration=3000, # 3 seconds per frame
            loop=0
        )
        output.seek(0)
        return output
