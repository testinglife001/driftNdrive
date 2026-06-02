# 📁 services/lead_scoring.py
# prospecting/services/lead_scoring.py


def calculate_score(text: str, ai_data: dict) -> int:
    """
    Score a lead 0-100.
    Both `text` (raw post) and `ai_data` (dict from classify_text) are required.
    """
    score = 0
    t = text.lower()

    # ── Intent / urgency keywords ─────────────────────────────────────────────
    if any(w in t for w in ["urgent", "need now", "asap", "dorkar"]):
        score += 30
    # Note: be tolerant to common post phrasing (e.g., "Need a Toyota Axio 2021", "I need/want to buy")
    if any(w in t for w in [
        "looking for", "looking", "need", "want", "want to buy", "want to", "buy", "purchase",
        "need a", "need an", "looking for a", "looking for an"
    ]):
        score += 20


    # ── Budget present ────────────────────────────────────────────────────────
    if ai_data.get("budget"):
        score += 20

    # ── Specific vehicle model ────────────────────────────────────────────────
    if ai_data.get("vehicle_model"):
        score += 15

    # ── AI confidence contribution ────────────────────────────────────────────
    try:
        score += int(float(ai_data.get("confidence", 0)) * 20)
    except (TypeError, ValueError):
        pass

    return min(score, 100)


def get_temperature(score: int) -> str:
    if score >= 70:
        return "hot"
    if score >= 40:
        return "warm"
    return "cold"
