# prospecting/admin.py
from django.contrib import admin
from .models import ProspectSignal, ProspectPendingReply

admin.site.register(ProspectSignal)
admin.site.register(ProspectPendingReply)
