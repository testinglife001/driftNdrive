import logging
from io import BytesIO

from PIL import Image, ImageDraw, ImageFont
from common.media_client import MediaClientError, generate_image
from common.media_prompts import automotive_poster_prompt

logger = logging.getLogger(__name__)

class BannerVideoService:
    W, H = 1080, 1080

    @staticmethod
    def _generate_gemini_image(prompt: str) -> BytesIO | None:
        """Generate through the shared media provider rotation."""
        try:
            result = generate_image(prompt, aspect_ratio="1:1")
            return result.get("image")
        except MediaClientError as e:
            logger.warning("Media image generation failed: %s", e)
            return None

    @staticmethod
    def _compose_ai_prompt(product) -> str:
        return automotive_poster_prompt(product, format_name="professional square launch poster")

    @staticmethod
    def generate_banner_set(product):
        """
        The main service method. 
        Tries Gemini -> then local PIL fallback.
        """
        prompt = BannerVideoService._compose_ai_prompt(product)
        
        # 1. Try Gemini
        poster_buf = BannerVideoService._generate_gemini_image(prompt)
        
        # 2. Final Fallback: Manual PIL Generation
        if not poster_buf:
            logger.info("Gemini failed. Using manual PIL engine.")
            poster_buf = BannerVideoService.generate_manual_pil_frame(product)

        return {
            "poster": poster_buf,
            "prompt": prompt,
            "provider": "gemini" if poster_buf else "manual" # simplified tracking
        }

    @staticmethod
    def generate_manual_pil_frame(product):
        """Your existing PIL drawing logic goes here as a safety net."""
        img = Image.new("RGB", (1080, 1080), (20, 20, 20))
        draw = ImageDraw.Draw(img)
        draw.text((100, 500), f"{product.brand} {product.name}", fill="white")
        buf = BytesIO()
        img.save(buf, format="JPEG")
        buf.seek(0)
        return buf
