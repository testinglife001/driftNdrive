import os
import hashlib
from django.conf import settings


def get_hash(data: bytes):
    return hashlib.sha256(data).hexdigest()


def save_image(file_bytes, folder, filename):
    path = os.path.join(settings.MEDIA_ROOT, folder)
    os.makedirs(path, exist_ok=True)

    full_path = os.path.join(path, filename)

    with open(full_path, "wb") as f:
        f.write(file_bytes)

    return full_path