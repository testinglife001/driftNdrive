# marketing/services/ai_service.py
"""
AI Content Generation — Car Earth
Engine: Gemini 2.0 Flash

All prompts are crafted to be CATCHY, SCROLL-STOPPING, and DESIRE-BUILDING —
the kind of content that makes someone stop mid-scroll and DM "How much?".
"""

import json
import logging
import os
import re
from django.conf import settings
from common.ai_client import generate_text, generate_json

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────────────────────
# AI Call helper
# ─────────────────────────────────────────────────────────────────────────────

def _gemini_call(prompt: str, system: str = None, model: str = "gemini-2.0-flash") -> str:
    try:
        return generate_text(prompt, system_instruction=system, model=model)
    except Exception as e:
        logger.error(f"Gemini call failed: {e}")
        raise

def _gemini_json(prompt: str, system: str = None, model: str = "gemini-2.0-flash") -> dict:
    try:
        return generate_json(prompt, system_instruction=system, model=model)
    except Exception as e:
        logger.error(f"Gemini JSON call failed: {e}")
        raise


# ─────────────────────────────────────────────────────────────────────────────
# System prompt
# ─────────────────────────────────────────────────────────────────────────────

SYSTEM_PROMPT = """\
You are the viral social media content strategist for Car Earth — Bangladesh's \
most sought-after Japanese car import showroom in Baridhara, Dhaka.

Your content formula:  DESIRE → PROOF → URGENCY → ACTION.
Every word must make someone stop scrolling, feel FOMO, and immediately message.

Car Earth details (use exactly):
• Phone/WhatsApp: 01617-063739 | 01919-930460
• Address: Plot-02, Road-18, Block-J, Baridhara, Dhaka
• Facebook Page: Car Earth

Rules:
1. Never use placeholder text. Only real vehicle data.
2. Skip any field that is blank — never write "N/A" or "[field]".
3. Bangla emotional hooks + English specs = irresistible combo.
4. End every post with strong WhatsApp CTA and 10-14 hashtags.
"""


# ─────────────────────────────────────────────────────────────────────────────
# Tone templates
# ─────────────────────────────────────────────────────────────────────────────

TONE_PROMPTS = {

    "standard": """\
Write a scroll-stopping Facebook post exactly like Car Earth's viral posts.

FORMAT:
🔥 [BOLD HEADLINE — make it irresistible]
✨ [One-line teaser that creates instant desire]
📍 Available NOW at Car Earth, Baridhara, Dhaka
🏆 Direct Japanese Auction Import | Grade Verified

Then sections with these EXACT emoji headers:
🔧 Vehicle Details
⚡ Engine & Performance
🚗 Design & Exterior
🛡️ Safety & Technology
⭐ Premium Features
🏆 Auction Grade & Import Info
💚 Why THIS Car Will Change Your Life
👨‍👩‍👧 Perfect For
📞 Claim This Car NOW
🔥 [Urgency line — limited stock / pre-booking]
❓ [Engagement question to boost comments]

End with 10-14 trending hashtags.
After === SHORT AD ===: write a 90-word scroll-stopping short ad.
""",

    "vip": """\
Write an ultra-premium luxury ad post for high-net-worth buyers.

Tone: Rolls-Royce level sophistication. English only.
• Headline must sound like a Forbes headline
• Use words like: Crafted. Exclusive. Rare. Curated. Elite.
• "For the few who know the difference."
• Specs as "Executive Features" — brief, powerful
• Close with: "Private Showroom Viewing by Appointment Only"
• Phone: 01617-063739

8-10 luxury hashtags.
After === SHORT AD ===: 90-word elite ad copy.
""",

    "seo": """\
Write an SEO-optimized Facebook post that reads like the answer to a Google search.

• Open with 3 powerful buyer questions they're Googling
  e.g. "Best hybrid car in Dhaka under 60 Lac?"
• Answer immediately with this car as THE solution
• Vehicle overview + value proposition
• Why Car Earth > Every other dealer
• SEO keyword sentence (natural, not spammy)
• End with hashtags

After === SHORT AD ===: 90-word discovery-focused ad copy.
""",

    "urgent": """\
Write a HIGH-URGENCY limited-time Facebook post.

• HEADLINE IN ALL CAPS — car name | grade | key stat
• STOCK STATUS in caps (ARRIVING THIS WEEK / BOOKING OPEN NOW)
• Repeat urgency 3+ times with countdown energy
• "First come first served" energy throughout
• Hard CTA with phone number 3 times
• Scarcity + FOMO in every line

After === SHORT AD ===: 90-word fire-sale urgency ad copy.
""",
}

LANG_PROMPTS = {
    "mixed":   "Write in Bangla+English mix. Bangla for emotions/hooks. English for specs/numbers.",
    "english": "Write entirely in English.",
    "bangla":  "Write entirely in Bangla except model names, specs, numbers, and hashtags.",
}


# ─────────────────────────────────────────────────────────────────────────────
# Vehicle data block
# ─────────────────────────────────────────────────────────────────────────────

def _vehicle_block(product) -> str:
    def row(label, val):
        if val and str(val).strip() not in ("", "0"):
            return f"  {label}: {val}"
        return None

    def disp(obj, field):
        try:
            return getattr(obj, f"get_{field}_display")()
        except Exception:
            return getattr(obj, field, "") or ""

    rows = [
        row("Brand", product.brand),
        row("Model / Grade", f"{product.name} {product.grade}".strip()),
        row("Year", product.model_year),
        row("Exterior Color", product.color),
        row("Interior Color", product.interior_color),
        row("Stock Code", product.stock_code),
        row("Engine", product.engine),
        row("Horsepower", product.horsepower),
        row("Transmission", disp(product,"transmission") or product.transmission),
        row("Drive Type", disp(product,"drive_type") or product.drive_type),
        row("Fuel Type", disp(product,"fuel_type") or product.fuel_type),
        row("Mileage", f"{product.mileage} KM (Auction Verified)" if product.mileage else None),
        row("Fuel Economy", product.fuel_economy),
        row("Body Type", product.body_type),
        row("Seating", product.seating),
        row("Airbags", product.airbags),
        row("Infotainment", product.infotainment),
        row("Safety", product.safety_systems),
        row("Auction Grade", disp(product,"auction_grade") or product.auction_grade),
        row("Stock Status", disp(product,"stock_status") or product.stock_status),
        row("Features", product.features),
        row("Special Offers", product.special_offers),
        row("Price", f"৳{product.price} BDT"),
    ]
    return "\n".join(r for r in rows if r)


# ─────────────────────────────────────────────────────────────────────────────
# AIService
# ─────────────────────────────────────────────────────────────────────────────

class AIService:

    # ── Facebook Post ─────────────────────────────────────────────────
    @staticmethod
    def generate_post_from_product(product) -> dict:
        tone = product.post_tone or "standard"
        lang = product.post_language or "mixed"

        user_prompt = f"""\
Create a VIRAL Facebook post for this vehicle.

VEHICLE DATA:
{_vehicle_block(product)}

POST STYLE:
{TONE_PROMPTS.get(tone, TONE_PROMPTS['standard'])}

LANGUAGE RULE:
{LANG_PROMPTS.get(lang, LANG_PROMPTS['mixed'])}

Write the full post, then on a new line write exactly:
=== SHORT AD ===
Then write the short ad (90-120 words, scroll-stopping, price + phone 01617-063739).
"""
        try:
            content = _gemini_call(user_prompt, system=SYSTEM_PROMPT)
            return AIService._parse_post(content, product)
        except Exception as e:
            logger.warning("[AIService] Post generation failed: %s", e)
            return AIService._fallback_post(product)

    @staticmethod
    def _parse_post(text: str, product) -> dict:
        parts    = text.split("=== SHORT AD ===", 1)
        caption  = parts[0].strip()
        short_ad = parts[1].strip() if len(parts) > 1 else ""
        hashtags = " ".join(
            ln.strip() for ln in caption.split("\n")
            if ln.strip().startswith("#")
        ) or "#CarEarth #JapanImport #DhakaCars"

        return {
            "caption":               caption,
            "short_ad":              short_ad,
            "hashtags":              hashtags,
            "seo_keywords":          f"{product.name} {product.brand} {product.model_year} Dhaka car import",
            "cta":                   "Call/WhatsApp: 01617-063739 | Visit Car Earth, Baridhara",
            "emojis":                "🚗🔥✅💎⭐🏆",
            "emotion_trigger_words": "Exclusive, Premium, Verified, Limited, Luxury, Dream",
            "audience_focus":        product.target_audience or "Car buyers in Dhaka",
        }

    @staticmethod
    def _fallback_post(product) -> dict:
        caption = (
            f"🚗✨ {product.model_year} {product.brand} {product.name} — এখনই Available!\n\n"
            f"💰 Price: ৳{product.price} BDT\n"
            f"🏆 Direct Japanese Auction Import\n"
            f"📍 Car Earth, Baridhara, Dhaka\n\n"
            f"📞 Call/WhatsApp: 01617-063739 | 01919-930460\n\n"
            f"🔥 Limited Stock — এখনই Book করুন!\n\n"
            f"#CarEarth #JapanImport #DhakaCars #BaridharaShowroom"
        )
        return {
            "caption": caption, "short_ad": caption,
            "hashtags": "#CarEarth #JapanImport #DhakaCars",
            "seo_keywords": f"{product.name} {product.brand} Dhaka",
            "cta": "Call/WhatsApp: 01617-063739",
            "emojis": "🚗🔥",
            "emotion_trigger_words": "Limited, Premium",
            "audience_focus": "Car buyers in Dhaka",
        }

    # ── Expert Review ─────────────────────────────────────────────────
    @staticmethod
    def generate_review_text(product) -> str:
        prompt = f"""\
You are Bangladesh's most respected Japanese car import expert writing for Car Earth.

Write a COMPELLING 4-6 sentence expert review that makes readers WANT this car.
Make it feel like a trusted friend's honest but enthusiastic recommendation.

VEHICLE: {product.model_year} {product.brand} {product.name} {product.grade}
ENGINE: {product.engine} | MILEAGE: {product.mileage} KM
FEATURES: {product.features}
AUCTION GRADE: {product.auction_grade}

Requirements:
• Open with a hook that creates instant desire
• Highlight comfort, reliability, fuel economy for Dhaka roads
• Mention auction grade verification as proof of quality
• Close with "This is a rare find. Don't miss it."
• Mix of English and Bangla feels authentic
• No placeholders. Only real data.
"""
        try:
            return _gemini_call(prompt)
        except Exception as e:
            logger.warning("[AIService] Review failed: %s", e)
            return (
                f"The {product.model_year} {product.brand} {product.name} is one of the finest "
                f"Japanese imports we've seen at Car Earth. Its {product.engine} engine delivers "
                f"exceptional performance on Dhaka's roads while keeping fuel costs impressively low. "
                f"With only {product.mileage} KM on the odometer and Auction Grade {product.auction_grade}, "
                f"this is a verified, showroom-quality vehicle. This is a rare find. Don't miss it."
            )

    # ── Story Caption ─────────────────────────────────────────────────
    @staticmethod
    def generate_story_caption(product, story_type: str = "photo") -> str:
        prompt = f"""\
Write a PUNCHY 3-line Facebook Story caption that stops the scroll.
Energy: excited friend showing you something amazing.

Car: {product.model_year} {product.brand} {product.name} {product.grade}
Price: ৳{product.price} BDT

Rules:
• Line 1: 🔥 Bold hook (e.g. "এই গাড়ি মিস করলে পস্তাবেন!")
• Line 2: Key detail + price (emoji-heavy)
• Line 3: 📞 01617-063739 | Swipe Up / DM Now
{'• Add: ▶ Watch this NOW' if story_type == 'video' else ''}
• Bangla+English mix
• NO hashtags (not visible on Stories)
Return ONLY the 3 lines.
"""
        try:
            return _gemini_call(prompt)
        except Exception as e:
            logger.warning("[AIService] Story caption failed: %s", e)
            return (
                f"🔥 {product.brand} {product.name} এখন Available!\n"
                f"💰 ৳{product.price} BDT | Grade {product.auction_grade}\n"
                f"📞 01617-063739 — এখনই DM করুন!"
            )

    # ── Reel Description ──────────────────────────────────────────────
    @staticmethod
    def generate_reel_description(product) -> str:
        prompt = f"""\
Write a HIGH-ENERGY Facebook Reel description that gets maximum engagement.
Think: excited car vlogger energy mixed with luxury showroom elegance.

Car: {product.model_year} {product.brand} {product.name} {product.grade}
Price: ৳{product.price} BDT
Features: {product.features or 'Premium Japanese import'}

Rules:
• 4-5 lines max
• Line 1: 🔥 Attention-grabbing hook
• Include price clearly
• Create FOMO — "এই chance বার বার আসে না"
• End with: 📞 01617-063739 | Car Earth, Baridhara
• Bangla+English mix
• 5-6 hashtags on last line

Return ONLY the description + hashtags.
"""
        try:
            return _gemini_call(prompt)
        except Exception as e:
            logger.warning("[AIService] Reel description failed: %s", e)
            return (
                f"🔥 {product.brand} {product.name} {product.model_year} — NOW at Car Earth!\n"
                f"💰 Price: ৳{product.price} BDT\n"
                f"🏆 Direct Japanese Auction | Grade {product.auction_grade}\n"
                f"📞 01617-063739 | Baridhara, Dhaka\n"
                f"#CarEarth #JapanImport #DhakaCars"
            )

    # ── Group Post ────────────────────────────────────────────────────
    @staticmethod
    def generate_group_post(product, group_obj) -> str:
        hint     = f"{group_obj.name} {group_obj.notes}".lower()
        is_buy   = any(w in hint for w in ["buy","sell","sale","বিক্রি","কিনুন","marketplace"])
        is_vip   = any(w in hint for w in ["vip","luxury","premium","executive"])

        if is_buy:
            tone = "Direct listing. Price first. Short, scannable. Serious buyers only energy."
        elif is_vip:
            tone = "Ultra-premium luxury. English only. Short, exclusive, aspirational."
        else:
            tone = "Car enthusiast community. Specs-focused. Friendly but exciting."

        prompt = f"""\
Write a Facebook GROUP post for Car Earth. {tone}

Group: {group_obj.name}
Car: {product.model_year} {product.brand} {product.name} {product.grade}
Price: ৳{product.price} BDT | Engine: {product.engine} | Mileage: {product.mileage} KM
Grade: {product.auction_grade} | Color: {product.color}
Features: {product.features}

Rules:
• Max 180 words
• Bangla+English mix (unless VIP — then English only)
• Price PROMINENT
• End: 📞 01617-063739 | 01919-930460 | Car Earth, Baridhara Dhaka
• 6-8 hashtags
• Do NOT mention "Car Earth Facebook Page" (this is a group, not page)
Return ONLY the post text.
"""
        try:
            return _gemini_call(prompt, system="You write viral car sales posts for Car Earth, Baridhara, Dhaka.")
        except Exception as e:
            logger.warning("[AIService] Group post failed: %s", e)
            return (
                f"🚗 {product.model_year} {product.brand} {product.name} {product.grade}\n"
                f"💰 ৳{product.price} BDT | Grade {product.auction_grade}\n"
                f"📍 Car Earth, Baridhara, Dhaka\n"
                f"📞 01617-063739 | 01919-930460\n"
                f"#CarEarth #JapanImport #DhakaCar"
            )

    # ── Ad Copy ───────────────────────────────────────────────────────
    @staticmethod
    def generate_ad_copy(product, objective: str = "OUTCOME_ENGAGEMENT") -> dict:
        obj_map = {
            "OUTCOME_TRAFFIC":    "drive WhatsApp messages and showroom visits",
            "OUTCOME_ENGAGEMENT": "get massive likes, comments, shares",
            "OUTCOME_LEADS":      "capture leads — name, number, budget",
            "OUTCOME_AWARENESS":  "build Car Earth brand recognition",
            "OUTCOME_SALES":      "close direct sales inquiries",
        }
        goal = obj_map.get(objective, "drive maximum engagement")

        prompt = f"""\
Write Facebook Ad copy to {goal} for this car.

Car: {product.model_year} {product.brand} {product.name} {product.grade}
Price: ৳{product.price} BDT
Features: {product.features or 'Premium Japanese import'}

Return ONLY valid JSON (no markdown, no explanation):
{{
  "headline": "max 40 chars — scroll-stopping hook",
  "body": "max 125 chars — desire + price + emoji",
  "description": "max 30 chars — urgency CTA",
  "cta_button": "CONTACT_US"
}}
cta_button must be one of: CONTACT_US, LEARN_MORE, WHATSAPP_MESSAGE, GET_QUOTE
"""
        try:
            return _gemini_json(prompt)
        except Exception as e:
            logger.warning("[AIService] Ad copy failed: %s", e)
            name_short = f"{product.model_year} {product.brand} {product.name}"[:38]
            return {
                "headline":    f"{name_short} 🔥"[:40],
                "body":        f"🚗 Premium Japanese Import | ৳{product.price} | Car Earth Baridhara"[:125],
                "description": "Message Us Now!"[:30],
                "cta_button":  "CONTACT_US",
            }

    # ── Image Alt Text ────────────────────────────────────────────────
    @staticmethod
    def generate_image_alt_text(product, view_angle: str = "") -> dict:
        VIEW_LABELS = {
            "front":"front view","rear":"rear view","side":"side view",
            "interior":"interior view","engine":"engine compartment",
            "360cam":"360-degree camera","other":"detail view",
        }
        view = VIEW_LABELS.get(view_angle, view_angle or "view")
        p = product

        prompt = f"""\
Write SEO-optimized image metadata for a car photo.

Car: {p.model_year} {p.brand} {p.name} {p.grade}
Color: {p.color} | View: {view} | Price: ৳{p.price}
Dealer: Car Earth, Baridhara, Dhaka

Return ONLY valid JSON:
{{
  "alt_text": "descriptive alt text max 120 chars for accessibility + SEO",
  "title": "short image title max 80 chars",
  "meta_description": "keyword-rich description max 250 chars for OG/catalog"
}}
"""
        try:
            data = _gemini_json(prompt)
            return {
                "alt_text":         str(data.get("alt_text",""))[:255],
                "title":            str(data.get("title",""))[:255],
                "meta_description": str(data.get("meta_description","")),
            }
        except Exception as e:
            logger.warning("[AIService] Alt text failed: %s", e)
            p_str = f"{p.model_year} {p.brand} {p.name}".strip()
            return {
                "alt_text":         f"{p_str} {view} – Car Earth Baridhara Dhaka"[:255],
                "title":            f"{p_str} – {view.title()}"[:255],
                "meta_description": f"{p_str} direct Japanese auction import at Car Earth, Baridhara, Dhaka. ৳{p.price} BDT.",
            }

    @staticmethod
    def generate_alt_text_for_all_images(product) -> int:
        """Batch generate alt text for all ProductImages without alt_text."""
        updated = 0
        for img in product.images.filter(alt_text=""):
            data = AIService.generate_image_alt_text(product, img.view_angle)
            img.alt_text         = data["alt_text"]
            img.title            = data["title"]           if not img.title            else img.title
            img.meta_description = data["meta_description"] if not img.meta_description else img.meta_description
            img.save(update_fields=["alt_text","title","meta_description"])
            updated += 1
        return updated

    # ── Hashtags ──────────────────────────────────────────────────────
    @staticmethod
    def generate_hashtags(product_name: str, features: str = "") -> str:
        try:
            prompt = f"Generate 12 viral Facebook hashtags for a Japanese imported car in Dhaka. " \
                     f"Car: {product_name}. Features: {features}. " \
                     f"Include brand, model, Dhaka location, and Car Earth branded tags. " \
                     f"Return only hashtags separated by spaces."
            return _gemini_call(prompt)
        except Exception:
            return "#CarEarth #JapanImport #DhakaCars #BaridharaShowroom #CarDealsdhaka"
