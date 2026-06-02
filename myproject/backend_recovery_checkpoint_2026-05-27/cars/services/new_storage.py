# 🧱 STEP 7 — STORAGE
# 📁 services/new_storage.py
import hashlib
import os
from django.conf import settings


def hash_file(data: bytes):
    return hashlib.sha256(data).hexdigest()


def save_file(data, folder, filename):
    path = os.path.join(settings.MEDIA_ROOT, folder)
    os.makedirs(path, exist_ok=True)

    full_path = os.path.join(path, filename)

    with open(full_path, "wb") as f:
        f.write(data)

    return full_path