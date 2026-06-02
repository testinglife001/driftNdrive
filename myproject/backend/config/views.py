# config/views.py

from django.http import HttpResponse

def terms(request):
    return HttpResponse("<h1>Terms of Service</h1><p>This app automates social media posting.</p>")

def privacy(request):
    return HttpResponse("<h1>Privacy Policy</h1><p>We do not store personal data.</p>")
