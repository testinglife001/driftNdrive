import json
from datetime import datetime, timezone

import requests
from django.conf import settings
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Check readiness for Gemini + Facebook/Instagram + YouTube publishing credentials."

    def _mask(self, value: str, keep: int = 6) -> str:
        if not value:
            return ""
        if len(value) <= keep * 2:
            return "*" * len(value)
        return f"{value[:keep]}...{value[-keep:]}"

    def _print_section(self, title: str):
        self.stdout.write("")
        self.stdout.write(self.style.MIGRATE_HEADING(f"[{title}]"))

    def _meta_get(self, path: str, params: dict):
        version = getattr(settings, "FACEBOOK_API_VERSION", "v19.0")
        base = f"https://graph.facebook.com/{version}"
        url = f"{base}/{path.lstrip('/')}"
        try:
            resp = requests.get(url, params=params, timeout=30)
            data = resp.json()
            return resp.status_code, data
        except Exception as exc:
            return 0, {"error": {"message": str(exc), "type": "client_exception"}}

    def handle(self, *args, **options):
        ai_provider = (getattr(settings, "AI_PROVIDER", "") or "").strip().lower()
        gemini_key = getattr(settings, "GEMINI_API_KEY", "")
        openrouter_key = getattr(settings, "OPENROUTER_API_KEY", "")
        groq_key = getattr(settings, "GROQ_API_KEY", "")
        local_fallback = bool(getattr(settings, "AI_LOCAL_FALLBACK", True))
        page_id = getattr(settings, "FACEBOOK_PAGE_ID", "")
        app_id = getattr(settings, "FACEBOOK_APP_ID", "")
        app_secret = getattr(settings, "FACEBOOK_APP_SECRET", "")
        access_token = getattr(settings, "FACEBOOK_EFFECTIVE_ACCESS_TOKEN", "") or getattr(
            settings, "FACEBOOK_ACCESS_TOKEN", ""
        )
        token_source = getattr(settings, "FACEBOOK_TOKEN_SOURCE", "FACEBOOK_ACCESS_TOKEN")
        ig_business_id = getattr(settings, "INSTAGRAM_BUSINESS_ID", "")
        yt_creds = getattr(settings, "YOUTUBE_CREDENTIALS", None)

        report = {
            "timestamp_utc": datetime.now(timezone.utc).isoformat(),
            "ai": {},
            "meta": {},
            "youtube": {},
            "ready": False,
        }

        self._print_section("AI / Gemini")
        report["ai"]["provider"] = ai_provider
        report["ai"]["gemini_key_present"] = bool(gemini_key)
        report["ai"]["openrouter_key_present"] = bool(openrouter_key)
        report["ai"]["groq_key_present"] = bool(groq_key)
        report["ai"]["local_fallback_enabled"] = local_fallback
        report["ai"]["text_provider_ready"] = bool(gemini_key or openrouter_key or groq_key or local_fallback)
        self.stdout.write(f"AI_PROVIDER: {ai_provider or '(empty)'}")
        self.stdout.write(f"GEMINI_API_KEY present: {bool(gemini_key)}")
        self.stdout.write(f"OPENROUTER_API_KEY present: {bool(openrouter_key)}")
        self.stdout.write(f"GROQ_API_KEY present: {bool(groq_key)}")
        self.stdout.write(f"AI_LOCAL_FALLBACK enabled: {local_fallback}")

        self._print_section("Meta Token / Scopes")
        report["meta"]["page_id"] = page_id
        report["meta"]["app_id"] = app_id
        report["meta"]["token_present"] = bool(access_token)
        report["meta"]["token_source"] = token_source
        self.stdout.write(f"FACEBOOK_PAGE_ID: {page_id or '(empty)'}")
        self.stdout.write(f"FACEBOOK_APP_ID: {app_id or '(empty)'}")
        self.stdout.write(f"FACEBOOK_TOKEN_SOURCE: {token_source}")
        self.stdout.write(f"FACEBOOK_ACCESS_TOKEN present: {bool(access_token)}")
        self.stdout.write(f"FACEBOOK_ACCESS_TOKEN masked: {self._mask(access_token)}")

        meta_ok = False
        ig_ok = False
        if app_id and app_secret and access_token:
            app_token = f"{app_id}|{app_secret}"
            status, token_debug = self._meta_get(
                "debug_token",
                {"input_token": access_token, "access_token": app_token},
            )
            report["meta"]["debug_token_status"] = status
            report["meta"]["debug_token"] = token_debug
            self.stdout.write(f"debug_token status: {status}")
            self.stdout.write(json.dumps(token_debug, ensure_ascii=False))

            data = token_debug.get("data", {}) if isinstance(token_debug, dict) else {}
            scopes = data.get("scopes", []) or []
            report["meta"]["scopes"] = scopes
            self.stdout.write(f"scopes: {scopes}")

            required_scopes = {
                "pages_manage_posts",
                "pages_read_engagement",
                "pages_show_list",
                "instagram_content_publish",
            }
            missing = sorted(required_scopes.difference(set(scopes)))
            report["meta"]["missing_required_scopes"] = missing
            self.stdout.write(f"missing required scopes: {missing}")

            st_page, page_info = self._meta_get(
                f"{page_id}",
                {
                    "fields": "id,name,access_token,instagram_business_account",
                    "access_token": access_token,
                },
            )
            report["meta"]["page_info_status"] = st_page
            report["meta"]["page_info"] = page_info
            self.stdout.write(f"page info status: {st_page}")
            self.stdout.write(json.dumps(page_info, ensure_ascii=False))

            if isinstance(page_info, dict) and "error" not in page_info:
                meta_ok = True

            if ig_business_id:
                st_ig, ig_info = self._meta_get(
                    f"{ig_business_id}",
                    {"fields": "id,username", "access_token": access_token},
                )
                report["meta"]["instagram_status"] = st_ig
                report["meta"]["instagram_info"] = ig_info
                self.stdout.write(f"instagram business status: {st_ig}")
                self.stdout.write(json.dumps(ig_info, ensure_ascii=False))
                if isinstance(ig_info, dict) and "error" not in ig_info:
                    ig_ok = True
        else:
            self.stdout.write("Skipping Meta debug calls: app_id/app_secret/access_token missing.")

        self._print_section("YouTube Credentials")
        yt_ok = False
        report["youtube"]["configured"] = bool(yt_creds)
        self.stdout.write(f"YOUTUBE_CREDENTIALS configured: {bool(yt_creds)}")

        try:
            from automobile.services.youtube import _get_youtube_credentials

            creds = _get_youtube_credentials()
            report["youtube"]["valid"] = bool(creds and getattr(creds, "valid", False))
            report["youtube"]["expired"] = bool(creds and getattr(creds, "expired", False))
            report["youtube"]["has_refresh_token"] = bool(creds and getattr(creds, "refresh_token", ""))
            report["youtube"]["client_id_masked"] = self._mask(getattr(creds, "client_id", ""))
            report["youtube"]["scopes"] = list(getattr(creds, "scopes", []) or [])
            self.stdout.write(f"valid: {report['youtube']['valid']}")
            self.stdout.write(f"expired: {report['youtube']['expired']}")
            self.stdout.write(f"has_refresh_token: {report['youtube']['has_refresh_token']}")
            self.stdout.write(f"client_id: {report['youtube']['client_id_masked']}")
            self.stdout.write(f"scopes: {report['youtube']['scopes']}")
            yt_ok = report["youtube"]["valid"] or report["youtube"]["has_refresh_token"]
        except Exception as exc:
            report["youtube"]["error"] = str(exc)
            self.stdout.write(self.style.ERROR(f"YouTube credential check failed: {exc}"))

        report["ready"] = bool(
            report["ai"]["text_provider_ready"]
            and meta_ok
            and ig_ok
            and yt_ok
        )

        self._print_section("Summary")
        self.stdout.write(json.dumps(report, ensure_ascii=False, indent=2))
        if report["ready"]:
            self.stdout.write(self.style.SUCCESS("READY: publishing prerequisites look valid."))
        else:
            self.stdout.write(self.style.WARNING("NOT READY: one or more prerequisites failed."))
