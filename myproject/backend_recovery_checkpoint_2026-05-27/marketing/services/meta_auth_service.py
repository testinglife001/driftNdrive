# 📁 marketing/services/meta_auth_service.py
import requests
from django.utils import timezone
from datetime import timedelta

GRAPH = "https://graph.facebook.com/v19.0"


class MetaAuthService:

    @staticmethod
    def exchange_long_lived_token(short_token, app_id, app_secret):
        url = f"{GRAPH}/oauth/access_token"
        params = {
            "grant_type": "fb_exchange_token",
            "client_id": app_id,
            "client_secret": app_secret,
            "fb_exchange_token": short_token,
        }
        return requests.get(url, params=params).json()

    @staticmethod
    def get_pages(user_token):
        url = f"{GRAPH}/me/accounts"
        return requests.get(url, params={"access_token": user_token}).json()

    @staticmethod
    def debug_token(token, app_id, app_secret):
        url = f"{GRAPH}/debug_token"
        params = {
            "input_token": token,
            "access_token": f"{app_id}|{app_secret}"
        }
        return requests.get(url, params=params).json()
    