# # cars/services/cloudinary_loader.py
import cloudinary.api


def get_car_images(folder):

    result = cloudinary.api.resources(
        type="upload",
        prefix=folder,
        max_results=50
    )

    images = [r["secure_url"] for r in result["resources"]]

    return images


