# social_media_manager/services/vehicle_marketing.py

def create_vehicle_post(vehicle):
    """
    Automatically create a social media post from vehicle data.
    """
    from social_media_manager.models import SocialAccount, SocialPost

    account = SocialAccount.objects.filter(is_active=True).first()
    if not account:
        return None

    caption = f"""
{vehicle.title}

Price: {vehicle.price}

Contact us today!
"""

    return SocialPost.objects.create(
        account=account,
        title=vehicle.title,
        caption=caption,
        status="draft",
    )