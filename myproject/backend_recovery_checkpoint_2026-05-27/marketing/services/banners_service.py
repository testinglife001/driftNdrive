import base64
import logging
import os
import textwrap
from io import BytesIO

# NEW SDK IMPORT
from google import genai
from google.genai import types
import openai
import requests
from PIL import Image, ImageDraw, ImageFont

logger = logging.getLogger(__name__)

# Config from .env
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY") or ""
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY") or ""
# The specific Nano Banana 2 Model ID
GEMINI_MODEL = "gemini-3.1-flash-image-preview" 

class BannerVideoService:
    W, H = 1080, 1080

    @staticmethod
    def _get_gemini_client():
        if not GEMINI_API_KEY:
            return None
        try:
            # Using the new 2026 SDK structure
            return genai.Client(api_key=GEMINI_API_KEY)
        except Exception as e:
            logger.error(f"Failed to initialize Gemini Client: {e}")
            return None

    @staticmethod
    def _generate_gemini_image(prompt: str) -> BytesIO | None:
        """Primary: Generate using Gemini 3.1 Flash Image."""
        client = BannerVideoService._get_gemini_client()
        if not client:
            return None

        try:
            response = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=[prompt],
                config=types.GenerateContentConfig(
                    response_modalities=["IMAGE"],
                    image_config=types.ImageConfig(aspect_ratio="1:1")
                )
            )
            
            # Extract image from the new SDK response format
            for part in response.candidates[0].content.parts:
                if part.inline_data:
                    image_bytes = base64.b64decode(part.inline_data.data)
                    buf = BytesIO(image_bytes)
                    buf.seek(0)
                    return buf
            return None
        except Exception as e:
            logger.warning(f"Gemini generation failed, falling back to OpenAI: {e}")
            return None

    @staticmethod
    def _generate_openai_image(prompt: str) -> BytesIO | None:
        """Secondary: Fallback to DALL-E 3."""
        if not OPENAI_API_KEY:
            return None
        try:
            # Standard OpenAI 2026 API call
            client = openai.OpenAI(api_key=OPENAI_API_KEY)
            response = client.images.generate(
                model="dall-e-3",
                prompt=prompt,
                size="1024x1024",
                quality="standard",
                n=1,
            )
            image_url = response.data[0].url
            img_data = requests.get(image_url).content
            buf = BytesIO(img_data)
            buf.seek(0)
            return buf
        except Exception as e:
            logger.error(f"OpenAI fallback also failed: {e}")
            return None

    @staticmethod
    def _compose_ai_prompt(product) -> str:
        return (
            f"A professional cinematic automotive advertisement for a {product.model_year} "
            f"{product.brand} {product.name}. The car is in {product.color or 'silver'} "
            f"parked in a modern luxury showroom in Dhaka. High-end lighting, 8k resolution, "
            f"marketing poster style. Price: {product.price} BDT."
        )

    @staticmethod
    def generate_banner_set(product):
        """
        The main service method. 
        Tries Gemini -> then OpenAI -> then local PIL fallback.
        """
        prompt = BannerVideoService._compose_ai_prompt(product)
        
        # 1. Try Gemini
        poster_buf = BannerVideoService._generate_gemini_image(prompt)
        
        # 2. Try OpenAI if Gemini failed
        if not poster_buf:
            logger.info("Attempting OpenAI fallback...")
            poster_buf = BannerVideoService._generate_openai_image(prompt)
            
        # 3. Final Fallback: Manual PIL Generation
        if not poster_buf:
            logger.info("Both AIs failed. Using manual PIL engine.")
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