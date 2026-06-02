from common.ai_prompts import vehicle_line


MEDIA_STYLE_RULES = """
Visual Quality & Polish Rules:
- Lighting: Use "Global Illumination", "Ray Tracing", "Golden Hour" or "Cinematic Studio" lighting. Emphasize soft shadows, high-end reflections on paint, and realistic ambient occlusion.
- Composition: Professional automotive photography style. Rule of thirds, low-angle "hero" shots, or eye-level tracking shots. Use shallow depth of field (bokeh) to isolate the vehicle.
- Realism: Photorealistic textures, accurate material properties (carbon fiber, metallic paint, leather, glass), and high dynamic range (HDR).
- Details: Ensure sharp details on headlights, alloy wheels, and interior stitching. No distorted geometry or "AI artifacts".
- Vibe: Aspirational, premium, and modern. Suitable for high-end marketing in Dhaka's luxury car market.
- Text Safety: If the model renders text, keep it minimal, clean, and legible. Avoid gibberish.
- Brand Safety: No fake logos, no extra wheels, no warped mirrors, no impossible reflections.
""".strip()


def automotive_poster_prompt(vehicle, *, format_name: str = "square 1:1 promo poster") -> str:
    return f"""
{MEDIA_STYLE_RULES}
Task: Create a premium {format_name} for the vehicle below.
Scene: A high-end minimalist glass showroom at night with city lights reflecting on the car's body.
Angle: Front 3/4 low-angle hero shot with safe space for headline text.
Vehicle Details:
{vehicle_line(vehicle)}
Quality: 8k, ultra-detailed, masterpiece, commercial photography, realistic paint reflections.
""".strip()


def automotive_product_image_prompt(vehicle) -> str:
    return f"""
{MEDIA_STYLE_RULES}
Task: Create a high-resolution 1:1 product catalog image.
Scene: Pure white studio background with professional soft-box lighting. Clean, sharp, and focused.
Focus: Extreme close-up on the front grille and sophisticated headlight design, with catalog-level clarity.
Vehicle Details:
{vehicle_line(vehicle)}
Quality: Sharp focus, macro details, commercial grade, realistic shadow grounding.
""".strip()


def automotive_story_prompt(vehicle) -> str:
    return f"""
{MEDIA_STYLE_RULES}
Task: Create a vertical 9:16 lifestyle story visual.
Scene: The vehicle parked in front of a modern architectural marvel in Dhaka (like a luxury hotel or corporate HQ) during sunset.
Vibe: Success, luxury, prestige, and clear swipe-up / inbox call-to-action space.
Vehicle Details:
{vehicle_line(vehicle)}
Quality: Cinematic, vertical mobile-optimized, high aesthetic, clear headline safe-zone.
""".strip()


def automotive_reel_prompt(vehicle, image_urls=None, *, format_name: str = "vertical 9:16 cinematic reel") -> str:
    image_urls = image_urls or []
    image_list = "\n".join(f"- {url}" for url in image_urls if url)
    return f"""
{MEDIA_STYLE_RULES}
Task: Create a storyboard concept for a {format_name}.
Visual Flow:
1. Start with a tight macro shot of the LED headlights turning on.
2. Smooth transition to a side profile tracking shot in a modern tunnel.
3. Interior reveal: focus on the infotainment system and premium upholstery.
4. Closing: The car stopping in front of a luxury showroom.
Vehicle Details:
{vehicle_line(vehicle)}
Reference image URLs:
{image_list or "- Recreate a consistent, photorealistic look based on specs."}
Quality: 120fps slow-motion feel, high-energy editing, premium motion graphics space, no warped motion.
""".strip()


def cinematic_video_prompt(vehicle) -> str:
    return f"""
{MEDIA_STYLE_RULES}
Task: Generate a 10-second cinematic hyper-realistic video.
Motion: The vehicle is gliding smoothly through a rain-slicked city street at night. Neon signs reflect beautifully on the wet pavement and the car's metallic paint.
Camera: Low-angle tracking shot from the side, moving synchronously with the car, with stable framing and no jitter.
Vehicle Details:
{vehicle_line(vehicle)}
Quality: 8k resolution, photorealistic, film grain, anamorphic lens flares, premium ad finish.
""".strip()


def image_to_video_prompt(vehicle) -> str:
    return f"""
{MEDIA_STYLE_RULES}
Task: Animate the provided image of this vehicle.
Motion: Gentle camera zoom-in towards the front grille. Subtle reflections of clouds moving across the windshield. The headlights should have a slight rhythmic glow. Keep geometry stable.
Atmosphere: Calm, luxurious, and high-end.
Vehicle Details:
{vehicle_line(vehicle)}
Quality: Stable motion, no distortion, professional cinematic animation, no flicker or morphing.
""".strip()



def product_video_prompt(vehicle) -> str:
    return f"""
Create a 5-second professional product showcase video.
Motion: 360-degree slow rotation of the vehicle in a high-tech dark studio with dramatic rim lighting and clean motion continuity.
Focus: The paint's metallic flake and the precision of the body lines.
Quality: Commercial grade, super-slow motion, 120fps feel, premium catalog realism.

{MEDIA_STYLE_RULES}

Vehicle:
{vehicle_line(vehicle)}
""".strip()


def automotive_banner_video_prompt(vehicle, *, format_name: str = "square 1:1 promo video banner") -> str:
    return f"""
Create a dynamic {format_name} for this vehicle.
Motion: Smooth camera pan across the vehicle's exterior, focusing on key design elements and the interior, with clean motion blur and stable framing.
Style: High-energy, modern, and engaging, suitable for short social media ads (6-10 seconds).
Music: Upbeat, royalty-free corporate track (implied).

{MEDIA_STYLE_RULES}

Vehicle:
{vehicle_line(vehicle)}
""".strip()


def marketing_banner_prompt(product) -> str:
    return f"""
{MEDIA_STYLE_RULES}
Task: Create a premium marketing banner visual for this vehicle.
Goal: clean square feed creative with a strong hero vehicle, copy-safe empty space, and high trust styling.
Focus: dealership-ready, realistic, minimal clutter, no fake logos, no fantasy body kits.
Vehicle Details:
{vehicle_line(product)}
Quality: polished commercial poster, crisp reflections, elegant typography safe-zone.
""".strip()


def marketing_reel_prompt(product) -> str:
    return f"""
{MEDIA_STYLE_RULES}
Task: Create a premium vertical reel visual for this vehicle marketing campaign.
Goal: cinematic 9:16 short-form ad with a strong opener, smooth motion cues, and a CTA-safe final frame.
Focus: honest vehicle presentation, premium showroom mood, and modern social-first pacing.
Vehicle Details:
{vehicle_line(product)}
Quality: cinematic, mobile-first, high contrast, clean motion, ad-ready.
""".strip()


def cars_reel_prompt(images=None, hooks=None, *, format_name: str = "vertical 9:16 automotive reel") -> str:
    images = images or []
    hooks = hooks or []
    image_list = "\n".join(f"- {url}" for url in images if url)
    hook_list = "\n".join(f"- {hook}" for hook in hooks if hook)
    return f"""
Create a premium {format_name} motion concept for a car dealership social post.
Motion Direction:
- Dynamic camera movements with smooth transitions, showcasing different angles of the vehicle.
- Incorporate slow-motion details of wheels, interior, and exterior design elements.
- Polished pacing, suitable for a 15-30 second social reel with a clear hook, mid-roll spec beats, and CTA ending.

Visual Elements:
- High-quality, realistic imagery.
- Clean and modern aesthetic, avoiding cluttered backgrounds.
- If multiple images are provided, create a cohesive narrative flow.

{MEDIA_STYLE_RULES}

Reference images for style/content (if provided):
{image_list or "- No specific image URLs provided. Generate a concept based on general automotive aesthetics."}

Key messages/hooks to incorporate as on-screen text or implied narrative (if provided):
{hook_list or "- No specific text hooks provided. Design with clean zones for potential text overlays."}
""".strip()


def vehicle_ads_banner_prompt(product) -> str:
    return f"""
Create a premium square automotive ad visual for this exact vehicle.
Visual direction: realistic showroom/editorial photography, crisp vehicle focus, clean reflections,
high-intent dealership ad, no exaggerated luxury fantasy, and generous safe room for ad copy overlays.
Emphasize trust, price clarity, and clean listing presentation.

{MEDIA_STYLE_RULES}

Vehicle:
{vehicle_line(product)}
""".strip()


def vehicle_ads_reel_prompt(product) -> str:
    return f"""
{MEDIA_STYLE_RULES}
Task: Create a vertical reel visual for a vehicle ads listing.
Goal: concise, high-conversion, showroom-realistic motion concept with spec beats and a clean CTA landing frame.
Focus: walkaround, cabin highlight, detail shot, and final price/CTA safe zone.

Vehicle:
{vehicle_line(product)}
""".strip()
