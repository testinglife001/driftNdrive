# 📁 2. automobile/services/group_queue.py
from automobile.models import Automobile

def get_pending_posts(limit=5):
    return Automobile.objects.filter(status="generated")[:limit]
