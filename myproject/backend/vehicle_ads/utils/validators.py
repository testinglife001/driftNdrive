# vehicle_ads/utils/validators.py
def validate_vehicle_text(text: str) -> str:
    if not text or not text.strip():
        raise ValueError("Vehicle text cannot be empty.")

    cleaned = text.strip()

    if len(cleaned) < 10:
        raise ValueError("Vehicle text is too short.")

    if len(cleaned) > 10000:
        raise ValueError("Vehicle text is too long.")

    return cleaned


def validate_facebook_credentials(page_id: str, access_token: str) -> None:
    if not page_id:
        raise ValueError("FACEBOOK_PAGE_ID is missing.")
    if not access_token:
        raise ValueError("FACEBOOK_ACCESS_TOKEN is missing.")
    