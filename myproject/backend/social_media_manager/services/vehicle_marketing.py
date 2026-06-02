# social_media_manager/services/vehicle_marketing.py

def create_vehicle_post(vehicle):
    """
    Automatically create a social media post from vehicle data.
    """
    from social_media_manager.models import SocialAccount, SocialPostDraft
    from common.ai_client import generate_text
    from common.ai_prompts import AUTOMOTIVE_MARKETING_SYSTEM, social_media_manager_post_prompt

    account = (
        SocialAccount.objects.select_related("user", "platform")
        .order_by("-created_at")
        .first()
    )
    if not account:
        return None

    try:
        caption = generate_text(
            prompt=social_media_manager_post_prompt(vehicle),
            system=AUTOMOTIVE_MARKETING_SYSTEM,
            temperature=0.7,
        )
    except Exception:
        caption = f"{vehicle.title}\n\nA clean, trusted option for serious buyers.\n\nContact us today for details."

    return SocialPostDraft.objects.create(
        user=account.user,
        account=account,
        title=vehicle.title,
        caption=caption,
        payload={
            "vehicle_title": vehicle.title,
            "vehicle_price": getattr(vehicle, "price", ""),
            "source": "social_media_manager",
        },
        status="draft",
    )
