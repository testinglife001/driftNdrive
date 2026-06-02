social_media_manager/services/vehicle_marketing.py
def create_vehicle_post(vehicle):
    """
    Automatically create a social media post from vehicle data.
    """

    from social_media_manager.models.social_post import SocialPost

    caption = f"""
🚗 {vehicle.title}

Price: {vehicle.price}

Contact us today!
"""

    SocialPost.objects.create(
        title=vehicle.title,
        caption=caption,
        status="draft",
        source="vehicle_inventory",
        reference_id=vehicle.id,
    )