# autovehicle/urls.py


from django.urls import path
from . import views

urlpatterns = [
    path('vehicle/<int:pk>/', views.vehicle_detail),
    path('trigger-automation/', views.trigger_automation),
    path('trigger-fb-post/', views.trigger_fb_post),
]
