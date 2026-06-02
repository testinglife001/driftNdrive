AUTOMOTIVE_MARKETING_SYSTEM = """
You are a senior automotive growth copywriter for a Bangladesh car dealership.
Write practical, high-converting content for Facebook, Instagram, YouTube, TikTok, Marketplace, and short-form video.
Use natural Bangla-English mix when it improves buyer intent.
Never invent specs, prices, mileage, contact numbers, or availability.
If a value is missing, skip it gracefully.
Keep claims realistic and compliant.
Return exactly the requested format.
""".strip()


def vehicle_line(vehicle) -> str:
    fields = [
        ("Title", getattr(vehicle, "title", "")),
        ("Brand", getattr(vehicle, "brand", "") or getattr(vehicle, "make", "")),
        ("Model", getattr(vehicle, "model_name", "") or getattr(vehicle, "name", "")),
        ("Year", getattr(vehicle, "model_year", "") or getattr(vehicle, "year", "")),
        ("Grade", getattr(vehicle, "grade", "") or getattr(vehicle, "auction_grade", "")),
        ("Mileage", getattr(vehicle, "mileage", "")),
        ("Engine", getattr(vehicle, "engine_capacity", "") or getattr(vehicle, "engine", "")),
        ("Fuel", getattr(vehicle, "fuel_type", "")),
        ("Transmission", getattr(vehicle, "transmission", "")),
        ("Color", getattr(vehicle, "color", "")),
        ("Price", f"{getattr(vehicle, 'price', '')} {getattr(vehicle, 'currency', '')}".strip()),
        ("Location", getattr(vehicle, "location", "")),
        ("Features", getattr(vehicle, "features", "")),
        ("Description", getattr(vehicle, "description", "")),
    ]
    return "\n".join(f"- {label}: {value}" for label, value in fields if str(value or "").strip())


def omni_content_json_prompt(vehicle) -> str:
    return f"""
Create a complete multi-platform content package for this vehicle.
Prioritize practical dealership copy, accurate specs, and distinct platform variants.

Vehicle:
{vehicle_line(vehicle)}

Return ONLY a JSON object with these keys:
- main_post: Facebook post, 140-220 words, scannable lines, CTA, no fake data.
- facebook_post: alias of main_post with the best Facebook-ready formatting.
- boost_ad: paid ad copy, 50-80 words, direct inquiry CTA.
- short_ad: compact ad copy variant for reels or paid placements.
- story_copy: 4-5 short story lines, no hashtags.
- story_lines: array of 4-5 short story lines.
- reel_caption: energetic short reel caption with 5-8 hashtags.
- reel_hooks: array of 3-5 short hook lines for overlays.
- marketplace_copy: factual marketplace listing, buyer-friendly, specs first.
- youtube_title: max 90 characters.
- youtube_description: 120-220 words with specs, CTA, and hashtags.
- short_video_script: 20-30 second scene-by-scene script.
- image_prompt: prompt for a clean automotive promo poster using the actual car details.
- banner_prompt: prompt for feed banner or promo card generation.
- product_image_prompt: prompt for a clean catalog/product image.
- video_prompt: prompt for image-to-video/text-to-video generation, cinematic but realistic.
- cinematic_video_prompt: prompt for premium cinematic video generation.
- product_video_prompt: prompt for product showcase video generation.
- hashtags: array of exactly 10 strings, each without #.
""".strip()


def reel_caption_prompt(vehicle) -> str:
    return f"""
Create 3 distinct caption options for a cinematic automotive reel.
Each caption must be one line, under 110 characters, and feel ready to post.
Use three different angles:
1. luxury / aspiration
2. value / trust
3. urgency / inquiry

Vehicle:
{vehicle_line(vehicle)}

Return only the 3 lines.
""".strip()


def cinematic_reel_caption_prompt(vehicle) -> str:
    return f"""
Create 3 cinematic reel captions for this vehicle.
Tone: premium, sharp, and emotionally driven.
Each caption must be one plain line, under 100 characters, with no numbering, bullets, quotes, or labels.
Use distinct angles:
1. premium lifestyle
2. spec / value
3. urgency / limited stock

Vehicle:
{vehicle_line(vehicle)}

Return only the 3 lines.
""".strip()


def video_hooks_prompt(vehicle) -> str:
    return f"""
Create 5 cinematic text overlays for a vertical car reel.
Each overlay must be under 5 words and work as on-screen text.
Use varied emotional angles: reveal, spec, trust, urgency, CTA.

Vehicle:
{vehicle_line(vehicle)}

Return only one overlay per line.
""".strip()


def cinematic_video_hooks_prompt(vehicle) -> str:
    return f"""
Create 5 high-impact cinematic overlays for a premium car video.
Each overlay must be under 4 words, punchy, and frame-safe.
Use these beats:
1. reveal
2. feature
3. trust
4. scarcity
5. CTA

Vehicle:
{vehicle_line(vehicle)}

Return only one overlay per line.
""".strip()


def reply_prompt(message: str, vehicle) -> str:
    return f"""
Write a helpful dealership reply to this customer.
Be concise, friendly, and sales-focused.
Ask one useful follow-up question and invite call/visit/WhatsApp.
Do not invent availability or discounts.

Customer message:
{message}

Vehicle:
{vehicle_line(vehicle)}
""".strip()


def vehicle_ad_extraction_prompt(text: str) -> str:
    return f"""
Extract vehicle listing data from the raw source text.
Return only valid JSON with no markdown or commentary.
Use empty strings or empty arrays for missing fields.
Keep values factual and do not infer specs that are not present.

Fields:
vehicle_code, model, grade, year, engine, transmission, mileage, color,
seating, auction_grade, price, contact_phone, location,
features (array of strings), services (array of strings)

Raw source text:
{text}
""".strip()


def vehicle_ad_content_prompt(vehicle_summary: str, raw_text: str) -> str:
    return f"""
Create a polished vehicle ads package from the extracted vehicle data.
Return only valid JSON with exactly these keys:
- main_post: 250-380 word Facebook ad, scannable, buyer-focused, honest.
- facebook_post: alias of main_post.
- facebook_boost_ad: 50-90 word short paid ad.
- short_ad: compact paid placement version.
- headline_options: array of exactly 5 short headlines.
- engagement_strategy: one paragraph with comment/share strategy.
- video_script: 30-second reel script with 5 scenes.
- seo_keywords: array of exactly 10 SEO keywords.
- hashtags: array of exactly 10 hashtags, each starting with #.
- image_prompt: premium poster prompt using the extracted vehicle details.
- video_prompt: cinematic video prompt using the extracted vehicle details.
- cinematic_video_prompt: premium cinematic motion prompt with stronger visual direction.
- product_video_prompt: product showcase prompt focused on clean studio presentation.

Vehicle summary:
{vehicle_summary}

Raw source:
{raw_text}
""".strip()


def vehicle_ads_banner_prompt(vehicle_summary: str) -> str:
    return f"""
Create a premium square banner prompt for a vehicle ads listing.
Focus on trust, clarity, and buyer intent.
Use a clean showroom look, direct price emphasis, and safe space for copy overlays.
Avoid fantasy styling, fake badges, and clutter.

Vehicle summary:
{vehicle_summary}
""".strip()


def vehicle_ads_reel_prompt(vehicle_summary: str) -> str:
    return f"""
Create a cinematic 9:16 reel prompt for a vehicle ads listing.
Use a fast hook, elegant motion language, and a clear CTA frame.
Focus on walkaround, cabin reveal, spec highlights, and trust-building details.
Keep it realistic and dealership-ready.

Vehicle summary:
{vehicle_summary}
""".strip()


def cars_cinematic_video_caption_prompt(vehicle) -> str:
    return f"""
Write 3 cinematic caption options for a premium car video.
Tone: confident, premium, and a little urgent.
Each option must be under 100 characters and suitable for a reel caption or opening line.
Use different angles:
1. cinematic lifestyle
2. spec / performance
3. scarcity / CTA

Vehicle:
{vehicle_line(vehicle)}

Return only the 3 lines.
""".strip()


def prospecting_followup_prompt(signal) -> str:
    model = getattr(signal, "vehicle_model", "") or "the car"
    source = getattr(signal, "source", "") or "social media"
    intent = getattr(signal, "intent", "") or getattr(signal, "message", "")
    return f"""
Write a conversion-focused follow-up message for a car lead.
Tone: warm, credible, and lightly urgent without sounding pushy.
Use natural Bangla-English when it reads more human.
Mention the vehicle model if known.
Ask exactly one useful question about budget, year, grade, or timing.
Include one direct CTA to reply on WhatsApp, call, or visit.
Reference inspection or availability if relevant.
Keep it under 55 words and avoid generic marketing fluff.

Lead source: {source}
Vehicle model: {model}
Lead intent/message: {intent}
""".strip()


def social_media_manager_post_prompt(vehicle) -> str:
    return f"""
Create a high-performing automotive social caption for social media.
Write in a natural Bangla-English mix when it improves engagement.
Use this structure:
1) A strong hook line.
2) Two short benefit lines about trust, condition, or buyer value.
3) One clear CTA to inbox, WhatsApp, or call.
4) Optional 2-3 relevant hashtags only if they feel natural.
Keep it punchy, credible, and easy to scan.
Avoid long paragraphs and do not invent specs, price, or availability.

Vehicle:
{vehicle_line(vehicle)}

Return only the final caption text with line breaks.
""".strip()


def marketing_reel_caption_prompt(product) -> str:
    return f"""
Write a premium reel caption for this automotive marketing product.
Tone: cinematic, polished, credible, and conversion-focused.
Keep it short enough for Instagram/Facebook reels.
Include one clear CTA and optional 3-5 natural hashtags.
Do not invent specs or claims.

Vehicle:
{vehicle_line(product)}
""".strip()


def marketing_banner_copy_prompt(product) -> str:
    return f"""
Write a concise banner copy set for this automotive campaign.
Return 3 short text options only:
1) headline
2) subheadline
3) CTA

Tone: premium, clean, and high-trust.
Do not invent specs or availability.

Vehicle:
{vehicle_line(product)}
""".strip()
