import json

import requests
from django.conf import settings
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "One-command connectivity self-test for Facebook, Instagram, and YouTube."

    def add_arguments(self, parser):
        parser.add_argument("--json", action="store_true", help="Print only JSON report.")

    def _mask(self, value: str) -> str:
        if not value:
            return ""
        if len(value) <= 10:
            return "*" * len(value)
        return f"{value[:6]}...{value[-4:]}"

    def _meta_get(self, path: str, params: dict):
        base = f"https://graph.facebook.com/{getattr(settings, 'FACEBOOK_API_VERSION', 'v25.0')}"
        url = f"{base}/{path.lstrip('/')}"
        try:
            resp = requests.get(url, params=params, timeout=30)
            data = resp.json()
            return resp.status_code, data
        except Exception as exc:
            return 0, {"error": {"message": str(exc), "type": "client_exception"}}

    def handle(self, *args, **options):
        json_only = bool(options.get("json"))

        app_id = getattr(settings, "FACEBOOK_APP_ID", "")
        app_secret = getattr(settings, "FACEBOOK_APP_SECRET", "")
        page_id = getattr(settings, "FACEBOOK_PAGE_ID", "")
        token = getattr(settings, "FACEBOOK_ACCESS_TOKEN", "")
        ig_id = getattr(settings, "INSTAGRAM_BUSINESS_ID", "")

        report = {
            "facebook": {"ok": False, "checks": {}},
            "instagram": {"ok": False, "checks": {}},
            "youtube": {"ok": False, "checks": {}},
            "overall_ok": False,
        }

        if not json_only:
            self.stdout.write(self.style.MIGRATE_HEADING("[Config]"))
            self.stdout.write(f"FACEBOOK_APP_ID: {app_id or '(empty)'}")
            self.stdout.write(f"FACEBOOK_PAGE_ID: {page_id or '(empty)'}")
            self.stdout.write(f"INSTAGRAM_BUSINESS_ID: {ig_id or '(empty)'}")
            self.stdout.write(f"FACEBOOK_ACCESS_TOKEN: {self._mask(token)}")
            self.stdout.write("")

        # Facebook
        fb_missing = [k for k, v in {
            "FACEBOOK_APP_ID": app_id,
            "FACEBOOK_APP_SECRET": app_secret,
            "FACEBOOK_PAGE_ID": page_id,
            "FACEBOOK_ACCESS_TOKEN": token,
        }.items() if not v]
        report["facebook"]["checks"]["missing_env"] = fb_missing

        if not fb_missing:
            app_token = f"{app_id}|{app_secret}"
            st_dbg, dbg = self._meta_get("debug_token", {
                "input_token": token,
                "access_token": app_token,
            })
            report["facebook"]["checks"]["debug_token_status"] = st_dbg
            report["facebook"]["checks"]["debug_token"] = dbg
            scopes = []
            if isinstance(dbg, dict):
                scopes = (dbg.get("data", {}) or {}).get("scopes", []) or []
            required_scopes = ["pages_show_list", "pages_read_engagement", "pages_manage_posts"]
            missing_scopes = [s for s in required_scopes if s not in scopes]
            report["facebook"]["checks"]["scopes"] = scopes
            report["facebook"]["checks"]["missing_scopes"] = missing_scopes

            st_page, page_info = self._meta_get(
                f"{page_id}",
                {"fields": "id,name", "access_token": token},
            )
            report["facebook"]["checks"]["page_status"] = st_page
            report["facebook"]["checks"]["page_info"] = page_info
            report["facebook"]["ok"] = (
                st_dbg == 200
                and not missing_scopes
                and st_page == 200
                and isinstance(page_info, dict)
                and "error" not in page_info
            )

        # Instagram
        ig_missing = [k for k, v in {
            "INSTAGRAM_BUSINESS_ID": ig_id,
            "FACEBOOK_ACCESS_TOKEN": token,
        }.items() if not v]
        report["instagram"]["checks"]["missing_env"] = ig_missing
        if not ig_missing:
            st_ig, ig_info = self._meta_get(
                f"{ig_id}",
                {"fields": "id,username", "access_token": token},
            )
            report["instagram"]["checks"]["account_status"] = st_ig
            report["instagram"]["checks"]["account_info"] = ig_info
            report["instagram"]["ok"] = (
                st_ig == 200 and isinstance(ig_info, dict) and "error" not in ig_info
            )

        # YouTube
        try:
            from automobile.services.youtube import _get_youtube_credentials
            from googleapiclient.discovery import build

            creds = _get_youtube_credentials()
            report["youtube"]["checks"]["credentials_present"] = bool(creds)
            report["youtube"]["checks"]["credentials_valid"] = bool(getattr(creds, "valid", False))
            report["youtube"]["checks"]["credentials_expired"] = bool(getattr(creds, "expired", False))
            report["youtube"]["checks"]["has_refresh_token"] = bool(getattr(creds, "refresh_token", ""))
            report["youtube"]["checks"]["scopes"] = list(getattr(creds, "scopes", []) or [])

            youtube = build("youtube", "v3", credentials=creds)
            ch = youtube.channels().list(part="id,snippet", mine=True, maxResults=1).execute()
            items = ch.get("items", []) if isinstance(ch, dict) else []
            report["youtube"]["checks"]["channels_found"] = len(items)
            report["youtube"]["checks"]["channel_id"] = items[0].get("id") if items else ""
            report["youtube"]["ok"] = len(items) > 0
        except Exception as exc:
            report["youtube"]["checks"]["error"] = str(exc)
            report["youtube"]["ok"] = False

        report["overall_ok"] = report["facebook"]["ok"] and report["instagram"]["ok"] and report["youtube"]["ok"]

        if json_only:
            self.stdout.write(json.dumps(report, ensure_ascii=False, indent=2))
            return

        self.stdout.write(self.style.MIGRATE_HEADING("[Facebook]"))
        self.stdout.write(self.style.SUCCESS("PASS") if report["facebook"]["ok"] else self.style.ERROR("FAIL"))
        self.stdout.write(json.dumps(report["facebook"]["checks"], ensure_ascii=False, indent=2))

        self.stdout.write(self.style.MIGRATE_HEADING("[Instagram]"))
        self.stdout.write(self.style.SUCCESS("PASS") if report["instagram"]["ok"] else self.style.ERROR("FAIL"))
        self.stdout.write(json.dumps(report["instagram"]["checks"], ensure_ascii=False, indent=2))

        self.stdout.write(self.style.MIGRATE_HEADING("[YouTube]"))
        self.stdout.write(self.style.SUCCESS("PASS") if report["youtube"]["ok"] else self.style.ERROR("FAIL"))
        self.stdout.write(json.dumps(report["youtube"]["checks"], ensure_ascii=False, indent=2))

        self.stdout.write(self.style.MIGRATE_HEADING("[Overall]"))
        if report["overall_ok"]:
            self.stdout.write(self.style.SUCCESS("PASS: all social connectivity checks succeeded."))
        else:
            self.stdout.write(self.style.WARNING("FAIL: one or more social connectivity checks failed."))
