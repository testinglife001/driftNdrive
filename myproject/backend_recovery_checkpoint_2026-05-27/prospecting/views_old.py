# 📁 views.py
# 📁 views.py
import hashlib
import requests
import json
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from urllib.parse import urlparse

from .models import ProspectSignal, ProspectPendingReply
from .services.ai_classifier import classify_text
from .services.lead_scoring import calculate_score

# Replace this with your actual n8n Webhook URL
N8N_WEBHOOK_URL = "http://localhost:5678/webhook/prospect-alert" 

def clean_fb_url(url):
    if not url:
        return ""
    parsed = urlparse(url)
    return f"{parsed.scheme}://{parsed.netloc}{parsed.path}"


def send_to_n8n_webhook(signal_data):
    """
    Sends structured lead data to n8n for WhatsApp/Twilio routing.
    Matches the keys expected by your Twilio node expression.
    """
    payload = {
        "lead_score": signal_data.get("score", 0),
        "vehicle_model": signal_data.get("vehicle_model", "Not Specified"),
        "raw_text": signal_data.get("raw_text", ""),
        "suggested_reply": signal_data.get("suggested_reply", ""),
        "post_url": signal_data.get("post_url", ""),
        "group_name": signal_data.get("group_name", ""),
        "timestamp": timezone.now().isoformat()
    }
    
    try:
        response = requests.post(N8N_WEBHOOK_URL, json=payload, timeout=10)
        print(f"🚀 n8n Webhook Status: {response.status_code}")
    except Exception as e:
        print(f"❌ n8n Webhook Failed: {e}")



@api_view(["POST"])
@permission_classes([AllowAny])
def ingest_signal(request):
    raw_text = request.data.get("raw_text")
    post_url = request.data.get("post_url")
    group_name = request.data.get("group_name")

    if not raw_text:
        return Response({"error": "No text provided"}, status=400)

    clean_url = clean_fb_url(post_url)
    dedupe_key = hashlib.sha256(clean_url.encode()).hexdigest()

    # 1. Deduplication
    if ProspectSignal.objects.filter(dedupe_key=dedupe_key).exists():
        return Response({"status": "duplicate skipped"})

    # 2. AI Classification & Extraction
    # Expected keys from classify_text: intent, vehicle_model, reply, confidence
    ai_result = classify_text(raw_text)
    
    if ai_result.get("intent") != "buy":
        return Response({"status": "ignored", "reason": "not a buyer intent"})

    # 3. Lead Scoring
    score = calculate_score(raw_text)

    # 4. Save to Database
    new_signal = ProspectSignal.objects.create(
        raw_text=raw_text,
        post_url=clean_url,
        group_name=group_name,
        dedupe_key=dedupe_key,
        ai_intent=ai_result.get("intent"),
        lead_score=score
    )

    # 5. Create Pending Reply (for dashboard/auto-reply tracking)
    ProspectPendingReply.objects.create(
        signal=new_signal,
        reply_text=ai_result.get("reply", "")
    )

    # 6. Prepare data for WhatsApp Alert
    alert_data = {
        "score": score,
        "vehicle_model": ai_result.get("vehicle_model"),
        "raw_text": raw_text,
        "suggested_reply": ai_result.get("reply"),
        "post_url": clean_url,
        "group_name": group_name
    }

    # 🔥 Trigger n8n Automation
    send_to_n8n_webhook(alert_data)

    return Response({"status": "lead_captured", "id": new_signal.id})







'''
# 📁 views.py
import hashlib
import requests
import json
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from urllib.parse import urlparse

from .models import ProspectSignal, ProspectPendingReply
from .services.ai_classifier import classify_text
from .services.lead_scoring import calculate_score

# Replace this with your actual n8n Webhook URL
N8N_WEBHOOK_URL = "http://localhost:5678/webhook/prospect-alert" 

def clean_fb_url(url):
    if not url:
        return ""
    parsed = urlparse(url)
    return f"{parsed.scheme}://{parsed.netloc}{parsed.path}"

def send_to_n8n_webhook(signal_data):
    """
    Sends structured lead data to n8n for WhatsApp/Twilio routing.
    Matches the keys expected by your Twilio node expression.
    """
    payload = {
        "lead_score": signal_data.get("score", 0),
        "vehicle_model": signal_data.get("vehicle_model", "Not Specified"),
        "raw_text": signal_data.get("raw_text", ""),
        "suggested_reply": signal_data.get("suggested_reply", ""),
        "post_url": signal_data.get("post_url", ""),
        "group_name": signal_data.get("group_name", ""),
        "timestamp": timezone.now().isoformat()
    }
    
    try:
        response = requests.post(N8N_WEBHOOK_URL, json=payload, timeout=10)
        print(f"🚀 n8n Webhook Status: {response.status_code}")
    except Exception as e:
        print(f"❌ n8n Webhook Failed: {e}")

@api_view(["POST"])
@permission_classes([AllowAny])
def ingest_signal(request):
    raw_text = request.data.get("raw_text")
    post_url = request.data.get("post_url")
    group_name = request.data.get("group_name")

    if not raw_text:
        return Response({"error": "No text provided"}, status=400)

    clean_url = clean_fb_url(post_url)
    dedupe_key = hashlib.sha256(clean_url.encode()).hexdigest()

    # 1. Deduplication
    if ProspectSignal.objects.filter(dedupe_key=dedupe_key).exists():
        return Response({"status": "duplicate skipped"})

    # 2. AI Classification & Extraction
    # Expected keys from classify_text: intent, vehicle_model, reply, confidence
    ai_result = classify_text(raw_text)
    
    if ai_result.get("intent") != "buy":
        return Response({"status": "ignored", "reason": "not a buyer intent"})

    # 3. Lead Scoring
    score = calculate_score(raw_text)

    # 4. Save to Database
    new_signal = ProspectSignal.objects.create(
        raw_text=raw_text,
        post_url=clean_url,
        group_name=group_name,
        dedupe_key=dedupe_key,
        ai_intent=ai_result.get("intent"),
        lead_score=score
    )

    # 5. Create Pending Reply (for dashboard/auto-reply tracking)
    ProspectPendingReply.objects.create(
        signal=new_signal,
        reply_text=ai_result.get("reply", "")
    )

    # 6. Prepare data for WhatsApp Alert
    alert_data = {
        "score": score,
        "vehicle_model": ai_result.get("vehicle_model"),
        "raw_text": raw_text,
        "suggested_reply": ai_result.get("reply"),
        "post_url": clean_url,
        "group_name": group_name
    }

    # 🔥 Trigger n8n Automation
    send_to_n8n_webhook(alert_data)

    return Response({"status": "lead_captured", "id": new_signal.id})
'''






'''
import hashlib
import random
import requests
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from .models import ProspectSignal, ProspectPendingReply
from .services.ai_classifier import classify_text
from .services.lead_scoring import calculate_score, get_temperature
from urllib.parse import urlparse
import requests
import json


def clean_fb_url(url):
    parsed = urlparse(url)
    return f"{parsed.scheme}://{parsed.netloc}{parsed.path}"


# Replace this with your actual n8n Webhook URL from the image you provided
N8N_WEBHOOK_URL = "http://localhost:5678/webhook/prospect-alert" 

def send_to_n8n_webhook(lead_text, post_url, group_name):
    """
    Sends the lead data to n8n to trigger the WhatsApp/Twilio flow.
    """
    payload = {
        "event": "new_lead",
        "message": lead_text,
        "url": post_url,
        "group": group_name,
        "timestamp": timezone.now().isoformat()
    }
    
    try:
        response = requests.post(
            N8N_WEBHOOK_URL, 
            json=payload, 
            timeout=10
        )
        print(f"🚀 n8n Webhook Status: {response.status_code}")
    except Exception as e:
        print(f"❌ n8n Webhook Failed: {e}")



@api_view(["POST"])
@permission_classes([AllowAny])
def ingest_signal(request):
    text = request.data.get("raw_text")
    post_url = request.data.get("post_url")
    group_name = request.data.get("group_name")

    if not text:
        return Response({"error": "No text provided"}, status=400)

    clean_url = clean_fb_url(post_url)
    dedupe_key = hashlib.sha256(clean_url.encode()).hexdigest()

    # Avoid duplicate alerts for the same post
    if ProspectSignal.objects.filter(dedupe_key=dedupe_key).exists():
        return Response({"status": "duplicate skipped"})

    # Save to Database
    new_signal = ProspectSignal.objects.create(
        raw_text=text,
        post_url=clean_url,
        group_name=group_name,
        dedupe_key=dedupe_key
    )

    # 🔥 Trigger n8n Automation
    send_to_n8n_webhook(text, clean_url, group_name)

    return Response({"status": "saved", "id": new_signal.id})
'''




'''
# views.py (Update)
import requests

def send_whatsapp_alert(lead_text, post_url):
    """
    Example using a generic WhatsApp API Gateway or Twilio.
    """
    token = "YOUR_API_TOKEN"
    phone = "YOUR_ADMIN_PHONE"
    message = f"🔥 New Lead Found!\n\nText: {lead_text[:100]}...\n\nLink: {post_url}"
    
    # Example using a common third-party API structure
    url = f"https://api.whatsapp.com/send?phone={phone}&text={message}"
    
    # If using a provider like Twilio/UltraMsg:
    # requests.post("https://api.provider.com/sendMessage", data={...})
    print(f"Alert sent to admin for post: {post_url}")
'''


'''
@api_view(["POST"])
@permission_classes([AllowAny])
def ingest_signal(request):
    text = request.data.get("raw_text")
    post_url = request.data.get("post_url")
    group_name = request.data.get("group_name")

    if not text:
        return Response({"error": "No text provided"}, status=400)

    clean_url = clean_fb_url(post_url)
    # dedupe_key = hashlib.sha256((text + clean_url).encode()).hexdigest()
    dedupe_key = hashlib.sha256(clean_url.encode()).hexdigest()

    if ProspectSignal.objects.filter(dedupe_key=dedupe_key).exists():
        return Response({"status": "duplicate skipped"})

    ai = classify_text(text)
    score = calculate_score(text, ai)
    temperature = get_temperature(score)

    # Fallback templates tailored for an importer
    templates = [
        "Hi! We have some excellent reconditioned options at our Baridhara showroom. What specs are you looking for?",
        "Thanks for your post! Are you leaning more towards a Toyota or a Honda for this?",
        "We can definitely help with that. Any preferred color, year, or mileage limits?",
        "We have matching inventory arriving soon. Drop by our showroom or let me know what specs matter most!",
        "Happy to help! What exact variant or trim are you searching for?"
    ]

    reply_text = ai.get("reply") or random.choice(templates)

    signal = ProspectSignal.objects.create(
        raw_text=text,
        normalized_text=text.lower(),
        post_url=clean_url,
        source_post_id="temp",
        dedupe_key=dedupe_key,
        group_name=group_name,
        detected_intent=ai.get("intent"),
        confidence=ai.get("confidence", 0),
        vehicle_model=ai.get("vehicle_model"),
        budget_text=ai.get("budget"),
        ai_summary=ai.get("summary"),
        suggested_reply=reply_text,
        lead_score=score,
        lead_temperature=temperature,
    )

    final_reply = reply_text

    if signal.detected_intent == "buy" and score >= 50:
        if not ProspectPendingReply.objects.filter(signal=signal).exists():
            ProspectPendingReply.objects.create(
                signal=signal,
                reply_text=reply_text,
                approved=True # Set to False in production if you want manual approval
            )

        # Send alert via n8n or direct WhatsApp webhook
        try:
            print("📲 Sending WhatsApp webhook...")
            requests.post(
                "http://localhost:5678/webhook/prospect-alert",
                json={
                    "signal_id": signal.id,
                    "lead_score": score,
                    "temperature": temperature,
                    "post_url": clean_url,
                    "raw_text": text,
                    "suggested_reply": final_reply,
                    "vehicle_model": ai.get("vehicle_model", "Unknown")
                },
                timeout=5
            )
            signal.last_alert_sent = timezone.now()
            signal.save()
            print("✅ Webhook sent successfully")
        except requests.RequestException as e:
            print(f"❌ Webhook error: {e}")

    return Response({"status": "saved", "reply": final_reply})
'''



'''
# 📁 views.py
# 📁 views.py
# 📁 views.py
@api_view(["POST"])
@permission_classes([AllowAny])
def ingest_signal(request):
    text = request.data.get("raw_text", "")
    post_url = request.data.get("post_url", "")
    group_name = request.data.get("group_name", "")

    if not text:
        return Response({"error": "No text provided"}, status=400)

    # 1. CLEAN TEXT (Remove the "Facebook" spam from the scraper)
    lines = text.split('\n')
    clean_lines = [line for line in lines if line.strip() != "Facebook"]
    final_text = "\n".join(clean_lines).strip()

    clean_url = clean_fb_url(post_url)
    
    # 2. TEMPORARY DEDUPE BYPASS (Uncomment this to test the same URL multiple times)
    # dedupe_key = hashlib.sha256((final_text[:50] + clean_url).encode()).hexdigest()
    dedupe_key = hashlib.sha256(clean_url.encode()).hexdigest()

    if ProspectSignal.objects.filter(dedupe_key=dedupe_key).exists():
        return Response({"status": "duplicate skipped"})

    # Add this inside ingest_signal before classify_text
    lines = text.split('\n')
    clean_lines = [line for line in lines if line.strip() != "Facebook"]
    text = "\n".join(clean_lines).strip()
    # 3. CLASSIFY & SCORE
    ai = classify_text(final_text)
    score = calculate_score(final_text, ai)
    temp = get_temperature(score)

    # 4. SAVE TO DATABASE
    signal = ProspectSignal.objects.create(
        raw_text=final_text,
        clean_text=final_text,
        post_url=clean_url,
        group_name=group_name,
        lead_score=score,
        temperature=temp,
        intent_type=ai.get("intent", "buy"),
        vehicle_model=ai.get("vehicle_model", ""),
        suggested_reply=ai.get("suggested_reply", "Hi! I saw your post. How can we help?"),
        dedupe_key=dedupe_key
    )

    # 5. SEND TO n8n (FORCE SEND REGARDLESS OF SCORE)
    # We removed the 'if score > X' check here
    try:
        requests.post(
            "http://localhost:5678/webhook/prospect-alert",
            json={
                "lead_score": score,
                "temperature": temp,
                "raw_text": final_text, # Using cleaned text
                "post_url": clean_url,
                "vehicle_model": signal.vehicle_model,
                "suggested_reply": signal.suggested_reply
            },
            timeout=5
        )
    except Exception as e:
        print(f"Webhook error: {e}")

    return Response({"status": "saved", "id": signal.id, "score": score})
'''



'''
# 📁 views.py
@api_view(["POST"])
@permission_classes([AllowAny])
def ingest_signal(request):
    text = request.data.get("raw_text", "")
    post_url = request.data.get("post_url", "")
    group_name = request.data.get("group_name", "")

    if not text:
        return Response({"error": "No text provided"}, status=400)

    # 1. Clean "Facebook" noise from text
    clean_lines = [line for line in text.split('\n') if line.strip().lower() != "facebook"]
    final_text = "\n".join(clean_lines).strip()

    clean_url = clean_fb_url(post_url)
    dedupe_key = hashlib.sha256(clean_url.encode()).hexdigest()

    if ProspectSignal.objects.filter(dedupe_key=dedupe_key).exists():
        return Response({"status": "duplicate skipped"})

    # AI Processing
    ai = classify_text(final_text)
    score = calculate_score(final_text, ai)

    # 2. SAVE (Fixed arguments to match standard models)
    signal = ProspectSignal.objects.create(
        raw_text=final_text,
        post_url=clean_url,
        group_name=group_name,
        lead_score=score,
        suggested_reply=ai.get("suggested_reply", ""),
        dedupe_key=dedupe_key
        # Removed 'clean_text', 'temperature', 'intent_type' as they caused the error
    )


    # 3. SEND TO n8n (This sends the WhatsApp alert)
    try:
        requests.post(
            "http://localhost:5678/webhook-test/prospect-alert", 
            json={
                "lead_score": score,
                "raw_text": final_text[:800],
                "post_url": clean_url,
                "vehicle_model": ai.get("vehicle_model", ""),
                "suggested_reply": ai.get("suggested_reply", "")
            },
            timeout=5
        )
    except Exception as e:
        print(f"Webhook failed: {e}")

    return Response({"status": "saved", "id": signal.id})
'''



@api_view(["GET"])
def get_followups(request):
    signals = ProspectSignal.objects.filter(
        follow_up_sent=False,
        detected_intent="buy",
        lead_score__gte=50
    )[:5]

    data = [{"id": s.id, "profile_url": s.post_url, "message": generate_followup(s)} for s in signals]
    return Response(data)

@api_view(["POST"])
def mark_followup_sent(request):
    try:
        signal = ProspectSignal.objects.get(id=request.data.get("id"))
        signal.follow_up_sent = True
        signal.last_contacted_at = timezone.now()
        signal.save()
        return Response({"status": "ok"})
    except ProspectSignal.DoesNotExist:
        return Response({"error": "Signal not found"}, status=404)

@api_view(["POST"])
def approve_reply(request):
    try:
        pending = ProspectPendingReply.objects.get(id=request.data.get("id"))
        pending.approved = True
        pending.save()
        return Response({"status": "approved"})
    except ProspectPendingReply.DoesNotExist:
        return Response({"error": "Reply not found"}, status=404)



# views.py (Update these specific functions)
@api_view(["GET"])
@permission_classes([AllowAny])
def auto_reply_queue(request):
    # Fixed: Order by most recent to ensure new leads are processed first
    replies = ProspectPendingReply.objects.filter(
        approved=True, 
        sent=False
    ).select_related("signal").order_by("-id")[:5]

    return Response([
        {"id": r.id, "message": r.reply_text, "post_url": r.signal.post_url} 
        for r in replies
    ])

@api_view(["POST"])
@permission_classes([AllowAny]) 
def mark_reply_sent(request):
    try:
        pending = ProspectPendingReply.objects.get(id=request.data.get("id"))
        pending.sent = True
        pending.save()
        return Response({"status": "ok"})
    except ProspectPendingReply.DoesNotExist:
        return Response({"error": "Reply not found"}, status=404)







'''
import hashlib
import random
import requests

from datetime import timedelta
from urllib.parse import urlparse

from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import ProspectSignal, ProspectPendingReply
from .services.ai_classifier import classify_text
from .services.lead_scoring import calculate_score, get_temperature
from .services.followup_generator import generate_followup


def clean_fb_url(url):
    parsed = urlparse(url)
    return f"{parsed.scheme}://{parsed.netloc}{parsed.path}"


@api_view(["POST"])
@permission_classes([AllowAny])
def ingest_signal(request):

    text = request.data.get("raw_text")
    post_url = request.data.get("post_url")
    group_name = request.data.get("group_name")

    if not text:
        return Response({"error": "No text"}, status=400)

    clean_url = clean_fb_url(post_url)

    dedupe_key = hashlib.sha256(
        (text + clean_url).encode()
    ).hexdigest()

    if ProspectSignal.objects.filter(
        dedupe_key=dedupe_key
    ).exists():
        return Response({"status": "duplicate skipped"})

    ai = classify_text(text)

    score = calculate_score(text, ai)

    temperature = get_temperature(score)

    templates = [
        "Hi! We may have some options for you. What specs are you looking for?",
        "Thanks for your post! Could you share preferred model/year/features?",
        "We can help with that—any preferred color or features?",
        "We may have matching inventory. What specs matter most to you?",
        "Happy to help—what exact variant are you looking for?"
    ]

    reply_text = random.choice(templates)

    signal = ProspectSignal.objects.create(
        raw_text=text,
        normalized_text=text.lower(),
        post_url=clean_url,
        source_post_id="temp",
        dedupe_key=dedupe_key,
        group_name=group_name,

        detected_intent=ai.get("intent"),
        confidence=ai.get("confidence", 0),

        vehicle_model=ai.get("vehicle_model"),
        budget_text=ai.get("budget"),

        ai_summary=ai.get("summary"),
        suggested_reply=reply_text,

        lead_score=score,
        lead_temperature=temperature,
    )

    final_reply = reply_text

    if temperature == "hot":
        final_reply = "🔥 HOT LEAD\n" + final_reply

    if signal.detected_intent == "buy" and score >= 50:

        if not ProspectPendingReply.objects.filter(
            signal=signal
        ).exists():

            ProspectPendingReply.objects.create(
                signal=signal,
                reply_text=reply_text,
                approved=True
            )

        try:

            print("📲 Sending WhatsApp webhook...")

            requests.post(
                "http://localhost:5678/webhook/prospect-alert",
                json={
                    "signal_id": signal.id,
                    "lead_score": score,
                    "temperature": temperature,
                    "post_url": clean_url,
                    "raw_text": text,
                    "suggested_reply": final_reply
                },
                timeout=5
            )

            print("✅ WhatsApp webhook sent")

            signal.last_alert_sent = timezone.now()
            signal.save()

        except Exception as e:

            print("❌ n8n webhook error:", e)

    return Response({
        "status": "saved",
        "reply": final_reply
    })


@api_view(["GET"])
def get_followups(request):

    cutoff = timezone.now() - timedelta(hours=24)

    signals = ProspectSignal.objects.filter(
        follow_up_sent=False,
        detected_intent="buy",
        lead_score__gte=50
    )[:5]

    data = []

    for s in signals:

        data.append({
            "id": s.id,
            "profile_url": s.post_url,
            "message": generate_followup(s)
        })

    return Response(data)


@api_view(["POST"])
def mark_followup_sent(request):

    signal_id = request.data.get("id")

    try:

        signal = ProspectSignal.objects.get(id=signal_id)

        signal.follow_up_sent = True
        signal.last_contacted_at = timezone.now()

        signal.save()

    except:
        pass

    return Response({"status": "ok"})


@api_view(["POST"])
def approve_reply(request):

    reply_id = request.data.get("id")

    try:

        pending = ProspectPendingReply.objects.get(id=reply_id)

        pending.approved = True
        pending.save()

        return Response({"status": "approved"})

    except:

        return Response({"error": "not found"})


@api_view(["GET"])
def auto_reply_queue(request):

    replies = ProspectPendingReply.objects.filter(
        approved=True,
        sent=False
    ).select_related("signal").order_by("created_at")[:5]

    return Response([
        {
            "id": r.id,
            "message": r.reply_text,
            "post_url": r.signal.post_url
        }
        for r in replies
    ])


@api_view(["POST"])
def mark_reply_sent(request):

    reply_id = request.data.get("id")

    try:

        pending = ProspectPendingReply.objects.get(id=reply_id)

        pending.sent = True

        pending.save()

        return Response({"status": "ok"})

    except:

        return Response({"error": "Not found"})
'''


