from __future__ import annotations


def upload_image_to_cloudinary(file_obj, folder='cars'):
    """Compatibility fallback: returns empty URL when cloud upload plumbing is unavailable."""
    return ''


def upload_media_to_cloudinary(file_obj, folder='cars', resource_type='auto'):
    """Compatibility fallback: returns empty URL when cloud upload plumbing is unavailable."""
    return ''
