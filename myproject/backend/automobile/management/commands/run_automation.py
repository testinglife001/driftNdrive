from __future__ import annotations

import asyncio

from django.core.management.base import BaseCommand, CommandError

from automobile.extension.auto_filler import fill_automobile_form
from automobile.extension.config import BrowserAutomationConfig
from automobile.extension.facebook_poster import FacebookGroupPoster
from automobile.extension.base_browser import BrowserSession


class Command(BaseCommand):
    help = "Run Playwright-based automobile automation flows."

    def add_arguments(self, parser):
        parser.add_argument("action", choices=["fill_form", "facebook_post"])
        parser.add_argument("--id", type=int, required=True)
        parser.add_argument("--url", type=str, default="")
        parser.add_argument("--group", type=str, default="", help="Single Facebook group URL, or comma/newline separated URLs.")
        parser.add_argument("--groups", type=str, default="", help="Multiple Facebook group URLs, comma/newline separated.")
        parser.add_argument("--headless", action="store_true", default=False)
        parser.add_argument("--headed", action="store_true", default=False)
        parser.add_argument("--debug", action="store_true", default=False)
        parser.add_argument("--delay", type=int, default=0)
        parser.add_argument("--reuse-session", action="store_true", default=True)
        parser.add_argument("--profile-path", type=str, default="")
        parser.set_defaults(headless=None, debug=None, reuse_session=None)

    def handle(self, *args, **options):
        headless = None
        if options.get("headed"):
            headless = False
        elif options.get("headless"):
            headless = True

        config = BrowserAutomationConfig.from_options(
            headless=headless,
            debug=options["debug"],
            reuse_session=options["reuse_session"],
            slow_mo_ms=options["delay"] or None,
            profile_path=options["profile_path"] or None,
        )

        if options["action"] == "fill_form":
            url = options["url"] or config.target_url
            if not url:
                raise CommandError("A form URL is required. Pass --url or set AUTOMATION_TARGET_URL.")
            result = asyncio.run(fill_automobile_form(options["id"], url, config=config))
            self.stdout.write(self.style.SUCCESS(str(result)))
            return

        if options["action"] == "facebook_post":
            raw_groups = "\n".join(
                value for value in [
                    options.get("group") or "",
                    options.get("groups") or "",
                    ",".join(config.facebook_group_urls),
                ] if value
            )
            group_urls = [
                item.strip()
                for chunk in raw_groups.splitlines()
                for item in chunk.split(",")
                if item.strip()
            ]
            group_urls = list(dict.fromkeys(group_urls))
            if not group_urls:
                raise CommandError("At least one group URL is required. Pass --group/--groups or set FACEBOOK_GROUP_URLS.")

            if not config.profile_path:
                config.persistent_context = False

            async def _run():
                poster = FacebookGroupPoster(options["id"], config=config)
                async with BrowserSession(config=config) as session:
                    return await poster.post_to_groups_in_tabs(session, group_urls)

            result = asyncio.run(_run())
            self.stdout.write(self.style.SUCCESS(str(result)))
            return

        raise CommandError(f"Unknown action: {options['action']}")
