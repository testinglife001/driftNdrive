from common.ai_client import generate_text
from common.content_schema import normalize_vehicle_content


def choose_best_images(image_urls):

    prompt = f"""
You are a video editor selecting the best photos for a car reel.

Choose the best 6 images from this list:
{image_urls}

Return only the selected URLs.
"""

    text = generate_text(prompt=prompt)
    urls = [part.strip() for part in text.replace(",", " ").split() if part.strip()][:6]
    normalized = normalize_vehicle_content(
        {"reel_hooks": urls, "main_post": "\n".join(urls), "raw_text": text},
        content_type="image_selection_package",
        source="cars.ai_image_selector",
    )
    normalized["selected_urls"] = urls
    normalized["raw"] = {"text": text, "candidate_urls": image_urls}
    return normalized


