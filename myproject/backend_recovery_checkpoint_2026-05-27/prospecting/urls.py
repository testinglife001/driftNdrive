# prospecting/urls.py
from django.urls import path
from .views import (
    ingest_signal,
    get_followups,
    mark_followup_sent,
    approve_reply,
    auto_reply_queue,
    mark_reply_sent
)

# prospecting/urls.py
urlpatterns = [
    path("ingest/",          ingest_signal),
    path("followups/",       get_followups),
    path("followup-sent/",   mark_followup_sent),
    path("approve-reply/",   approve_reply),
    path("auto-reply-queue/", auto_reply_queue),
    path("mark-reply-sent/", mark_reply_sent),
]
