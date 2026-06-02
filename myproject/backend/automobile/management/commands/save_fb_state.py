from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Open Facebook in Playwright and save the browser login session to fb_state.json."

    def add_arguments(self, parser):
        parser.add_argument(
            "--seconds",
            type=int,
            default=180,
            help="How long to keep the browser open for manual login.",
        )
        parser.add_argument(
            "--output",
            default="../scraper/fb_state.json",
            help="Output storage-state JSON path, relative to backend/ by default.",
        )

    def handle(self, *args, **options):
        import time
        from pathlib import Path

        from django.conf import settings
        from playwright.sync_api import sync_playwright

        output_path = Path(options["output"])
        if not output_path.is_absolute():
            output_path = settings.BASE_DIR / output_path
        output_path.parent.mkdir(parents=True, exist_ok=True)

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=False)
            context = browser.new_context()
            page = context.new_page()
            page.goto("https://www.facebook.com", wait_until="domcontentloaded")

            self.stdout.write(
                self.style.WARNING(
                    f"Log in to Facebook in the opened browser. Waiting {options['seconds']} seconds."
                )
            )
            time.sleep(options["seconds"])
            context.storage_state(path=str(output_path))
            browser.close()

        self.stdout.write(self.style.SUCCESS(f"Saved Facebook session to {output_path}"))
