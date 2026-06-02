# 1️⃣ cars/throttles.py ✅ NEW (IMPORTANT FIX)
from rest_framework.throttling import ScopedRateThrottle


class GenerateAdThrottle(ScopedRateThrottle):
    scope = "generate_ad"