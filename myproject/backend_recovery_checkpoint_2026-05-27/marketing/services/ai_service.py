# marketing/services/ai_service.py
"""
AI content generation for Car Earth.
Engine: OpenAI GPT-4o-mini  →  hardcoded fallback.

FIXES:
- Removed duplicate generate_post_from_product()
- Removed duplicate _fallback()
- Removed duplicate _vehicle_block() static method (module-level function used)
- Removed duplicate client() / _openai() factory (kept _openai())
- Added missing `import json` and `import logging`
- logger now defined
- generate_image_alt_text strips markdown fences before json.loads()
- generate_alt_text_for_all_images() added
"""

import json
import logging
import os

from django.conf import settings
from openai import OpenAI

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────────────────────
# Prompts
# ─────────────────────────────────────────────────────────────────────────────

SYSTEM_PROMPT = """You are the social media content writer for Car Earth, a Japanese car import showroom in Baridhara, Dhaka, Bangladesh.

Car Earth contact details (always use these exactly):
- Phone / WhatsApp: 01617-063739 and 01919-930460
- Address: Plot-02, Road-18, Block-J, South Point School Project, Baridhara, Dhaka
- Page name: Car Earth

Write Facebook posts exactly as they appear on the real Car Earth page — structured, emoji-rich,
with section headers, bullet point specs, Bangla+English mix, urgency lines, and strong CTAs.

CRITICAL: Never write placeholder text. Only use the actual vehicle data provided.
If a field says "Not specified", skip that line gracefully."""

TONE_INSTRUCTIONS = {
    "standard": """
Write exactly like Car Earth's real Facebook posts.
Structure: HEADLINE → Available now at Car Earth, Baridhara, Dhaka → Direct Japanese Auction Import | Verified
Sections: 🔧 Vehicle Details | ⚡ Engine & Performance | 🚗 Wheels & Exterior | 🛡️ Safety & Technology
         ⭐ Key Features | 🏆 Auction Information | 💚 Why Choose This Car | 👥 Perfect For
         📞 Call To Action | 🔥 Urgency Line | ❓ Engagement Question
End with 10-14 hashtags.
""",
    "vip": """
Luxury executive style. Rules:
- Dramatic aspirational headline
- Luxury vocabulary throughout
- "Executive Specifications Include:" section
- Close with "Private Viewing by Appointment Only"
- English only, 8-10 premium hashtags.
""",
    "seo": """
SEO / search-style post. Rules:
- Open with 2-3 buyer search questions
- Clean vehicle overview
- Key features bullets
- Why Choose This Car section
- SEO keyword line then hashtags.
""",
    "urgent": """
Urgent deal tone. Rules:
- HEADLINE: car name | key spec | grade
- STATUS LINE IN CAPS (BOOKING OPEN / ARRIVING SOON)
- Repeat urgency 3+ times
- Strong CTA with phone.
""",
}

LANG_INSTRUCTIONS = {
    "mixed":   "Write in natural Bangla + English mixed. Bangla for emotional hooks, English for specs.",
    "english": "Write entirely in English.",
    "bangla":  "Write entirely in Bangla script except model names, numbers, and hashtags.",
}


# ─────────────────────────────────────────────────────────────────────────────
# Vehicle data formatter  (module-level — used by AIService methods)
# ─────────────────────────────────────────────────────────────────────────────

def _vehicle_block(product) -> str:
    def row(label, val):
        if val and str(val).strip() not in ("", "0", "Not specified"):
            return f"{label}: {val}"
        return None

    def safe_display(obj, field):
        try:
            return getattr(obj, f"get_{field}_display")()
        except Exception:
            return getattr(obj, field, "") or ""

    rows = [
        row("Brand",         product.brand),
        row("Model / Grade", f"{product.name} {getattr(product,'grade','')}".strip()),
        row("Year",          product.model_year),
        row("Exterior Color",getattr(product,"color","") or getattr(product,"color_options","")),
        row("Interior",      getattr(product,"interior_color","")),
        row("Stock Code",    getattr(product,"stock_code","")),
        row("Engine",        product.engine),
        row("Horsepower",    getattr(product,"horsepower","")),
        row("Transmission",  safe_display(product,"transmission") or product.transmission),
        row("Drive Type",    safe_display(product,"drive_type") or getattr(product,"drive_type","")),
        row("Fuel Type",     safe_display(product,"fuel_type") or product.fuel_type),
        row("Mileage",       f"{product.mileage} KM (Auction Verified)" if product.mileage else None),
        row("Fuel Economy",  getattr(product,"fuel_economy","")),
        row("Seating",       getattr(product,"seating","")),
        row("Auction Grade", safe_display(product,"auction_grade") or getattr(product,"auction_grade","")),
        row("Stock Status",  safe_display(product,"stock_status") or getattr(product,"stock_status","")),
        row("Key Features",  product.features),
        row("Price",         f"৳{product.price} BDT"),
    ]
    return "\n".join(r for r in rows if r)


# ─────────────────────────────────────────────────────────────────────────────
# AIService
# ─────────────────────────────────────────────────────────────────────────────

class AIService:

    @staticmethod
    def _openai() -> OpenAI:
        key = getattr(settings, "OPENAI_API_KEY", os.getenv("OPENAI_API_KEY", ""))
        if not key:
            raise ValueError("OPENAI_API_KEY is not configured in settings / .env")
        return OpenAI(api_key=key)

    # ── Facebook post ─────────────────────────────────────────────────
    @staticmethod
    def generate_post_from_product(product) -> dict:
        try:
            return AIService._generate_openai(product)
        except Exception as e:
            logger.warning("[AIService] OpenAI failed (%s) — using fallback.", e)
            return AIService._fallback(product)

    @staticmethod
    def _user_prompt(product) -> str:
        tone = getattr(product,"post_tone","standard") or "standard"
        lang = getattr(product,"post_language","mixed") or "mixed"
        return f"""Generate a Facebook post for this vehicle.

VEHICLE DATA:
{_vehicle_block(product)}

POST STYLE:
{TONE_INSTRUCTIONS.get(tone, TONE_INSTRUCTIONS['standard'])}

LANGUAGE:
{LANG_INSTRUCTIONS.get(lang, LANG_INSTRUCTIONS['mixed'])}

After the full post write this exact separator:
===SHORT_AD===
Then write a short Facebook ad caption (90-120 words). Include price and phone 01617-063739.
"""

    @staticmethod
    def _generate_openai(product) -> dict:
        client = AIService._openai()
        resp = client.chat.completions.create(
            model="gpt-4o-mini", temperature=0.85, max_tokens=1600,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user",   "content": AIService._user_prompt(product)},
            ],
        )
        return AIService._parse(resp.choices[0].message.content, product)

    @staticmethod
    def _parse(text: str, product) -> dict:
        parts    = text.split("===SHORT_AD===", 1)
        caption  = parts[0].strip()
        short_ad = parts[1].strip() if len(parts) > 1 else ""
        hashtags = " ".join(
            ln.strip() for ln in caption.split("\n") if ln.strip().startswith("#")
        ) or "#CarEarth #JapanImport #CarDealsDhaka #BaridharaShowroom"
        return {
            "caption":               caption,
            "short_ad":              short_ad,
            "hashtags":              hashtags,
            "seo_keywords":          f"{product.name}, {product.brand}, {product.model_year}, Dhaka",
            "cta":                   "Call / WhatsApp: 01617-063739 | Visit Car Earth, Baridhara",
            "emojis":                "🚗🔥✅💎⭐",
            "emotion_trigger_words": "Exclusive, Premium, Verified, Limited",
            "audience_focus":        product.target_audience or "Car buyers in Dhaka",
        }

    @staticmethod
    def _fallback(product) -> dict:
        caption = (
            f"🚗 {product.model_year} {product.brand} {product.name}\n\n"
            f"📌 Price: ৳{product.price} BDT\n"
            f"📍 Car Earth, Baridhara, Dhaka\n"
            f"📞 Call / WhatsApp: 01617-063739\n\n"
            f"🔥 Limited stock — contact us today!"
        )
        return {
            "caption":               caption,
            "short_ad":              caption,
            "hashtags":              "#CarEarth #JapanImport #CarDealsDhaka #BaridharaShowroom",
            "seo_keywords":          f"{product.name}, {product.brand}, Dhaka",
            "cta":                   "Call / WhatsApp: 01617-063739",
            "emojis":                "🚗🔥",
            "emotion_trigger_words": "Limited, Premium",
            "audience_focus":        "Car buyers in Dhaka",
        }

    # ── Hashtags ─────────────────────────────────────────────────────
    @staticmethod
    def generate_hashtags(product_name: str, features: str) -> str:
        try:
            client = AIService._openai()
            resp = client.chat.completions.create(
                model="gpt-4o-mini", max_tokens=200,
                messages=[{"role":"user","content":
                    f"Generate 10-14 Facebook hashtags for a Japanese imported car in Dhaka. "
                    f"Car: {product_name}. Features: {features}. "
                    f"Return only hashtags separated by spaces, starting with #."
                }],
            )
            return resp.choices[0].message.content.strip()
        except Exception as e:
            logger.warning("[AIService] Hashtag generation failed: %s", e)
            return "#CarEarth #JapanImport #CarDealsDhaka #BaridharaShowroom"

    # ── Image alt text ────────────────────────────────────────────────
    @staticmethod
    def generate_image_alt_text(product, view_angle: str = "") -> dict:
        VIEW_LABELS = {
            "front":"front view","rear":"rear view","side":"side view",
            "interior":"interior","engine":"engine compartment",
            "360cam":"360-degree camera display","other":"detail shot",
        }
        view_label = VIEW_LABELS.get(view_angle, view_angle or "detail shot")
        p = product
        try:
            client = AIService._openai()
            resp = client.chat.completions.create(
                model="gpt-4o-mini", max_tokens=200,
                messages=[{"role":"user","content":
                    f"Write image metadata for this car photo.\n"
                    f"Car: {p.model_year} {p.brand} {p.name} {getattr(p,'grade','')}\n"
                    f"Color: {getattr(p,'color','')}\nView: {view_label}\nPrice: ৳{p.price} BDT\n\n"
                    f"Return ONLY a JSON object with exactly these keys:\n"
                    f'{{"alt_text":"max 120 chars","title":"max 80 chars","meta_description":"max 300 chars"}}'
                }],
            )
            raw = resp.choices[0].message.content.strip()
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
            data = json.loads(raw.strip())
            return {
                "alt_text":         str(data.get("alt_text",""))[:255],
                "title":            str(data.get("title",""))[:255],
                "meta_description": str(data.get("meta_description","")),
            }
        except Exception as e:
            logger.warning("[AIService] alt text generation failed: %s", e)
            p_str = f"{p.model_year} {p.brand} {p.name}".strip()
            return {
                "alt_text":         f"{p_str} – {view_label} – Car Earth Baridhara Dhaka"[:255],
                "title":            f"{p_str} – {view_label.title()}"[:255],
                "meta_description": f"Direct Japanese auction import. {p_str}. ৳{p.price} BDT. Car Earth, Baridhara, Dhaka.",
            }

    @staticmethod
    def generate_alt_text_for_all_images(product) -> int:
        updated = 0
        for img in product.images.filter(alt_text=""):
            data = AIService.generate_image_alt_text(product, img.view_angle)
            img.alt_text         = data["alt_text"]
            img.title            = data["title"]           if not img.title else img.title
            img.meta_description = data["meta_description"] if not img.meta_description else img.meta_description
            img.save(update_fields=["alt_text","title","meta_description"])
            updated += 1
        return updated

    # ── Expert review ─────────────────────────────────────────────────
    @staticmethod
    def generate_review_text(product) -> str:
        prompt = (
            f"You are a Japanese car expert reviewing a vehicle for Car Earth Dhaka.\n"
            f"Write a professional, persuasive 'Expert Opinion' (Review) for:\n\n"
            f"VEHICLE: {product.model_year} {product.brand} {product.name} {product.grade}\n"
            f"FEATURES: {product.features}\n\n"
            f"Rules:\n- 3 to 5 sentences.\n- Focus on comfort, fuel economy, Japanese reliability.\n"
            f"- Mention why it is perfect for Dhaka roads.\n- Professional, authoritative yet exciting tone.\n"
            f"- Mix of English and Bangla if appropriate.\n- No placeholders."
        )
        try:
            client = AIService._openai()
            resp = client.chat.completions.create(
                model="gpt-4o-mini", max_tokens=300,
                messages=[{"role":"user","content":prompt}],
            )
            return resp.choices[0].message.content.strip()
        except Exception as e:
            logger.warning("[AIService] Review generation failed: %s", e)
            return (
                f"The {product.name} is an exceptional choice for those seeking reliability "
                f"and premium comfort. Its fuel efficiency and Japanese engineering make it a "
                f"top contender for city driving in Dhaka."
            )