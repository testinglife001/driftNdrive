# prospecting/views.py
import hashlib
import random
import requests
from urllib.parse import urlparse

from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import ProspectSignal, ProspectPendingReply
from .services.ai_classifier import classify_text
from .services.lead_scoring import calculate_score, get_temperature
from .services.followup_generator import generate_followup

# ─── CONFIG ────────────────────────────────────────────────────────────────────
# Set this to your actual n8n webhook URL (production or test)
N8N_WEBHOOK_URL = "http://localhost:5678/webhook/prospect-alert"
# N8N_WEBHOOK_URL = "http://host.docker.internal:5678/webhook/prospect-alert"

# Minimum score to fire a WhatsApp alert via n8n
ALERT_SCORE_THRESHOLD = 30


# ─── HELPERS ───────────────────────────────────────────────────────────────────
def clean_fb_url(url):
    """Strip query params / tracking from a Facebook URL."""
    if not url:
        return ""
    parsed = urlparse(url)
    return f"{parsed.scheme}://{parsed.netloc}{parsed.path}"


def clean_post_text(text):
    """Remove Facebook UI noise injected by the scraper's innerText()."""
    if not text:
        return ""
    lines = text.split("\n")
    noise = {"facebook", "like", "reply", "share", "comment", "author", "admin"}
    clean = [l for l in lines if l.strip().lower() not in noise and l.strip()]
    return "\n".join(clean).strip()


def send_to_n8n(payload: dict):
    """
    POST structured lead data to n8n which routes it to WhatsApp/Twilio.
    Non-blocking — failure is logged but never crashes the ingest view.
    """
    try:
        print("Sending payload:", payload)

        resp = requests.post(
            N8N_WEBHOOK_URL,
            json=payload,
            timeout=8
        )

        print("N8N RESPONSE:", resp.status_code)
        print(resp.text)

        return resp.status_code == 200

    except Exception as exc:
        print("N8N FAILED:", exc)
        return False


# ─── INGEST ────────────────────────────────────────────────────────────────────
@api_view(["POST"])
@permission_classes([AllowAny])
def ingest_signal(request):
    """
    Called by scraper.js for every candidate post.
    Pipeline:
      1. Clean & deduplicate
      2. AI classification (buy / not_relevant)
      3. Lead scoring + temperature
      4. Save ProspectSignal + ProspectPendingReply
      5. Fire n8n webhook → WhatsApp alert
    """
    raw_text  = request.data.get("raw_text", "")
    post_url  = request.data.get("post_url", "")
    group_name = request.data.get("group_name", "")

    if not raw_text:
        return Response({"error": "No text provided"}, status=400)

    # 1. Clean text
    final_text = clean_post_text(raw_text)
    clean_url  = clean_fb_url(post_url)

    # 2. Deduplication — keyed on URL so the same post is never processed twice
    dedupe_key = hashlib.sha256(clean_url.encode()).hexdigest()
    if ProspectSignal.objects.filter(dedupe_key=dedupe_key).exists():
        return Response({"status": "duplicate_skipped"})

    # 3. AI classification
    ai = classify_text(final_text)

    if ai.get("intent") != "buy":
        return Response({"status": "ignored", "reason": "not_buyer_intent"})

    # 4. Scoring
    score       = calculate_score(final_text, ai)   # ← both args required
    temperature = get_temperature(score)

    # Fallback reply templates if AI didn't produce one
    fallback_replies = [
        "Hi! We have excellent reconditioned options at our Baridhara showroom. What specs are you looking for? 🚗",
        "Thanks for your post! Are you leaning towards Toyota or Honda?",
        "We can help with that — any preferred color, year, or mileage limit?",
        "We have matching inventory arriving soon. Drop by our showroom or let me know what specs matter most!",
        "Happy to help! What exact variant or trim are you searching for?",
    ]
    suggested_reply = ai.get("reply") or random.choice(fallback_replies)

    # 5. Save to DB
    signal = ProspectSignal.objects.create(
        raw_text        = final_text,
        normalized_text = final_text.lower(),
        post_url        = clean_url,
        source_post_id  = dedupe_key[:32],   # stable surrogate ID from the URL hash
        dedupe_key      = dedupe_key,
        group_name      = group_name,
        detected_intent = ai.get("intent", "buy"),
        confidence      = ai.get("confidence", 0),
        vehicle_model   = ai.get("vehicle_model", ""),
        budget_text     = ai.get("budget", ""),
        ai_summary      = ai.get("summary", ""),
        suggested_reply = suggested_reply,
        lead_score      = score,
        lead_temperature= temperature,
    )

    # 6. Pending reply record (for dashboard)
    ProspectPendingReply.objects.create(
        signal     = signal,
        reply_text = suggested_reply,
        approved   = False,   # requires manual approval from dashboard
    )

    # 7. Fire n8n webhook → WhatsApp alert
    # 7. Fire WhatsApp for ALL buyer leads
    webhook_payload = {
        "signal_id": signal.id,
        "lead_score": score,
        "lead_temperature": temperature,
        "vehicle_model": signal.vehicle_model or "Not Specified",
        "budget": signal.budget_text or "",
        "raw_text": final_text[:800],
        "suggested_reply": suggested_reply,
        "post_url": clean_url,
        "group_name": group_name,
        "timestamp": timezone.now().isoformat(),
        "alert_type": "new_lead"
    }

    print("\n🔥 NEW LEAD DETECTED — Sending WhatsApp...")
    sent = send_to_n8n(webhook_payload)

    if sent:
        signal.last_alert_sent = timezone.now()
        signal.save(update_fields=["last_alert_sent"])


    # 8. Send SECOND alert if score > 30
    if score > 30:
        high_score_payload = {
            **webhook_payload,
            "alert_type": "high_priority",
            "priority_message": f"🔥 HIGH SCORE LEAD DETECTED ({score})"
        }

        print(f"\n🚨 HIGH PRIORITY LEAD ({score}) — Sending SECOND WhatsApp...")
        send_to_n8n(high_score_payload)

    return Response({
        "status"     : "lead_captured",
        "id"         : signal.id,
        "score"      : score,
        "temperature": temperature,
    })


# ─── FOLLOW-UPS ────────────────────────────────────────────────────────────────
@api_view(["GET"])
@permission_classes([AllowAny])
def get_followups(request):
    """Return up to 5 unsent follow-ups for high-scoring buyer leads."""
    signals = ProspectSignal.objects.filter(
        follow_up_sent=False,
        detected_intent="buy",
        lead_score__gte=50,
    ).order_by("-lead_score")[:5]

    data = [
        {
            "id"         : s.id,
            "profile_url": s.post_url,
            "score"      : s.lead_score,
            "temperature": s.lead_temperature,
            "message"    : generate_followup(s),
        }
        for s in signals
    ]
    return Response(data)


@api_view(["POST"])
@permission_classes([AllowAny])
def mark_followup_sent(request):
    try:
        signal = ProspectSignal.objects.get(id=request.data.get("id"))
        signal.follow_up_sent    = True
        signal.last_contacted_at = timezone.now()
        signal.save(update_fields=["follow_up_sent", "last_contacted_at"])
        return Response({"status": "ok"})
    except ProspectSignal.DoesNotExist:
        return Response({"error": "Signal not found"}, status=404)


# ─── REPLY QUEUE ───────────────────────────────────────────────────────────────
@api_view(["POST"])
@permission_classes([AllowAny])
def approve_reply(request):
    try:
        pending = ProspectPendingReply.objects.get(id=request.data.get("id"))
        pending.approved = True
        pending.save(update_fields=["approved"])
        return Response({"status": "approved"})
    except ProspectPendingReply.DoesNotExist:
        return Response({"error": "Reply not found"}, status=404)


@api_view(["GET"])
@permission_classes([AllowAny])
def auto_reply_queue(request):
    """Return approved-but-unsent replies ordered newest first."""
    replies = ProspectPendingReply.objects.filter(
        approved=True,
        sent=False,
    ).select_related("signal").order_by("-id")[:5]

    return Response([
        {
            "id"      : r.id,
            "message" : r.reply_text,
            "post_url": r.signal.post_url,
            "score"   : r.signal.lead_score,
        }
        for r in replies
    ])


@api_view(["POST"])
@permission_classes([AllowAny])
def mark_reply_sent(request):
    try:
        pending = ProspectPendingReply.objects.get(id=request.data.get("id"))
        pending.sent = True
        pending.save(update_fields=["sent"])
        return Response({"status": "ok"})
    except ProspectPendingReply.DoesNotExist:
        return Response({"error": "Reply not found"}, status=404)
    