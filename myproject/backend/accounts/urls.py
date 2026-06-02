# accounts/urls.py

from django.urls import path
from .views import RegisterView, LoginView, ProfileView, facebook_login
from rest_framework_simplejwt.views import TokenRefreshView


urlpatterns = [

    path("register/", RegisterView.as_view()),

    path("login/", LoginView.as_view()),

    path("facebook-login/", facebook_login),

    path("refresh/", TokenRefreshView.as_view()),

    path("profile/", ProfileView.as_view()),

]