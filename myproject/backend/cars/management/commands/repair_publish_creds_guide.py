from django.conf import settings
from django.core.management.base import BaseCommand
from urllib.parse import quote


class Command(BaseCommand):
    help = "Print exact URLs and required settings to regenerate Meta + YouTube publish credentials."

    def handle(self, *args, **options):
        app_id = getattr(settings, "FACEBOOK_APP_ID", "")
        redirect_uri = getattr(settings, "SITE_BASE_URL", "http://127.0.0.1:8000").rstrip("/") + "/api/marketing/oauth/callback/"
        scopes = "pages_show_list,pages_manage_posts,pages_read_engagement,instagram_basic,instagram_content_publish"
        oauth_url = (
            f"https://www.facebook.com/v25.0/dialog/oauth"
            f"?client_id={app_id}"
            f"&redirect_uri={quote(redirect_uri, safe='')}"
            f"&scope={quote(scopes, safe=',')}"
            f"&response_type=code"
        )

        self.stdout.write(self.style.MIGRATE_HEADING("[Meta Re-Auth URLs]"))
        self.stdout.write(f"1) Facebook OAuth consent URL:\n{oauth_url}\n")
        self.stdout.write("2) Meta Graph API Explorer:\nhttps://developers.facebook.com/tools/explorer/\n")
        self.stdout.write("3) Meta Access Token Debugger:\nhttps://developers.facebook.com/tools/debug/accesstoken/\n")
        self.stdout.write("4) Page access token exchange docs:\nhttps://developers.facebook.com/docs/pages/access-tokens/\n")
        self.stdout.write("5) Instagram Content Publishing docs:\nhttps://developers.facebook.com/docs/instagram-api/guides/content-publishing/\n")

        self.stdout.write(self.style.MIGRATE_HEADING("[YouTube Re-Auth URLs]"))
        self.stdout.write("1) Google Cloud Console APIs:\nhttps://console.cloud.google.com/apis/library/youtube.googleapis.com\n")
        self.stdout.write("2) OAuth Credentials page:\nhttps://console.cloud.google.com/apis/credentials\n")
        self.stdout.write("3) OAuth consent screen:\nhttps://console.cloud.google.com/apis/credentials/consent\n")
        self.stdout.write("4) OAuth Playground (manual token minting):\nhttps://developers.google.com/oauthplayground/\n")
        self.stdout.write("5) YouTube upload scope reference:\nhttps://www.googleapis.com/auth/youtube.upload\n")

        self.stdout.write(self.style.MIGRATE_HEADING("[Required .env Values]"))
        required = [
            "AI_PROVIDER=gemini",
            "GEMINI_API_KEY=...",
            "FACEBOOK_APP_ID=...",
            "FACEBOOK_APP_SECRET=...",
            "FACEBOOK_PAGE_ID=...",
            "FACEBOOK_ACCESS_TOKEN=...",
            "INSTAGRAM_BUSINESS_ID=...",
            "FACEBOOK_API_VERSION=v19.0 or v25.0",
            "YOUTUBE_CREDENTIALS=<path-to-token.json>",
            "YOUTUBE_CHANNEL_ID=...",
            "SITE_BASE_URL=http://127.0.0.1:8000 (or your public callback base)",
        ]
        for item in required:
            self.stdout.write(f"- {item}")

        self.stdout.write(self.style.MIGRATE_HEADING("[Validation Commands]"))
        self.stdout.write("python manage.py check_publish_readiness")
        self.stdout.write("python manage.py repair_publish_creds_guide")
