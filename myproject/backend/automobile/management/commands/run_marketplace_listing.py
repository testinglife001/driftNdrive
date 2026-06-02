from __future__ import annotations

from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Run the backend Marketplace vehicle listing automation for an Automobile listing."

    def add_arguments(self, parser):
        parser.add_argument("--id", type=int, required=True, help="Marketplace listing or automobile ID")
        parser.add_argument("--headless", action="store_true", default=False)
        parser.add_argument("--headed", action="store_true", default=False)
        parser.add_argument("--profile-path", type=str, default="")

    def handle(self, *args, **options):
        listing_id = options["id"]
        headless = False if options.get("headed") else bool(options["headless"])

        try:
            from automobile.services.marketplace_bot import create_marketplace_listing
        except Exception as exc:  # noqa: BLE001
            raise CommandError(f"Could not import marketplace automation: {exc}") from exc

        result = create_marketplace_listing(listing_id, headless=headless, profile_path=options["profile_path"] or None)
        self.stdout.write(self.style.SUCCESS(str(result)))
