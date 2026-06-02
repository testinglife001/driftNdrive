from __future__ import annotations

from pathlib import Path
from typing import Any
import asyncio

from asgiref.sync import sync_to_async
from playwright.async_api import Page

from automobile.models import Automobile

from .ajax_handler import await_idle
from .config import BrowserAutomationConfig
from .helpers import format_price
from .image_handler import ImageHandler
from .logger import get_logger
from .retry_engine import async_retry
from .screenshot_manager import capture_failure


class FacebookGroupPoster:
    def __init__(self, automobile_id: int, config: BrowserAutomationConfig | None = None):
        self.automobile_id = int(automobile_id)
        self.automobile = None
        self.config = config or BrowserAutomationConfig()
        self.logger = get_logger(log_dir=self.config.log_dir)

    async def _load_automobile(self) -> Automobile:
        if self.automobile is None:
            self.automobile = await sync_to_async(Automobile.objects.get)(pk=self.automobile_id)
        return self.automobile

    def build_caption(self, auto: Automobile | None = None) -> str:
        auto = auto or self.automobile
        if auto is None:
            raise RuntimeError("Automobile record has not been loaded.")
        parts = [
            f"{auto.year or ''} {auto.make or ''} {auto.model or ''}".strip(),
            f"Mileage: {auto.mileage or ''}".strip(),
            f"Fuel Type: {auto.fuel_type or ''}".strip(),
            f"Transmission: {auto.transmission or ''}".strip(),
            f"Price: {format_price(auto.price)}".strip(),
            f"Location: {auto.location or ''}".strip(),
            "",
            auto.description or "",
        ]
        return "\n".join(part for part in parts if part is not None).strip()

    def image_url_block(self, auto: Automobile | None = None) -> str:
        auto = auto or self.automobile
        if auto is None:
            raise RuntimeError("Automobile record has not been loaded.")
        seen: set[str] = set()
        urls: list[str] = []
        for raw in auto.get_all_image_urls():
            value = str(raw or "").strip()
            if value.startswith(("http://", "https://")) and value not in seen:
                seen.add(value)
                urls.append(value)
        return "\n".join(urls)

    async def _find_composer(self, page: Page):
        selectors = [
            "div[role='button']:has-text('Create a post')",
            "div[role='button']:has-text('Write something')",
            "div[role='button']:has-text(\"What's on your mind\")",
            "div[role='button']:has-text('Public post')",
            "div[role='textbox'][contenteditable='true']",
            "div[aria-label*='Write a post' i][role='button']",
            "div[aria-label*='Write something' i][role='button']",
            "div[aria-label*=\"What's on your mind\" i][role='button']",
            "div[aria-label*='Create a post' i][role='button']",
            "span:has-text('Write something')",
            "span:has-text(\"What's on your mind\")",
        ]
        for selector in selectors:
            loc = page.locator(selector).first
            try:
                await loc.wait_for(state="visible", timeout=4000)
                return loc
            except Exception:
                continue
        return None

    def _looks_redirected(self, url: str) -> bool:
        value = (url or "").lower()
        return any(token in value for token in ["/login", "/checkpoint", "two_step", "recover", "www.facebook.com/?ref="])

    async def post_to_group(self, page: Page, group_url: str) -> dict[str, Any]:
        async def _attempt():
            return await self._post_once(page, group_url)

        try:
            return await async_retry(_attempt, attempts=self.config.retry_count, delay_ms=self.config.retry_delay_ms)
        except Exception as exc:
            artifact = await capture_failure(
                page,
                Path(self.config.screenshot_dir),
                "facebook_post_failure",
                capture_html=self.config.capture_html_on_failure,
                capture_screenshot=self.config.capture_screenshot_on_failure,
            )
            self.logger.exception("Facebook group post failed: %s", exc)
            return {"success": False, "group_url": group_url, "error": str(exc), "artifacts": artifact}

    async def post_to_groups(self, page: Page, group_urls: list[str]) -> list[dict[str, Any]]:
        results = []
        for group_url in group_urls:
            results.append(await self.post_to_group(page, group_url))
        return results

    async def post_to_groups_in_tabs(self, session, group_urls: list[str]) -> list[dict[str, Any]]:
        results = []
        for group_url in group_urls:
            page = await session.new_page()
            results.append(await self.post_to_group(page, group_url))
        return results

    async def _paste_text(self, textbox, text: str) -> None:
        await textbox.click()
        try:
            await textbox.fill("")
        except Exception:
            pass
        await textbox.type(text, delay=10)

    async def _append_text(self, textbox, text: str) -> None:
        await textbox.click()
        await textbox.type(text, delay=10)

    async def _preview_count(self, dialog) -> int:
        try:
            return await dialog.locator("img").count()
        except Exception:
            return 0

    async def _wait_for_url_preview(self, dialog, image_urls: list[str], baseline: int, timeout_ms: int = 25_000) -> bool:
        if not image_urls:
            return True
        deadline = timeout_ms / 1000
        waited = 0.0
        while waited < deadline:
            try:
                if await self._preview_count(dialog) > baseline:
                    return True
                text = (await dialog.inner_text(timeout=1000)).lower()
                if "content isn't available" in text or "content is not available" in text:
                    return False
                for url in image_urls:
                    host = ""
                    try:
                        from urllib.parse import urlparse

                        host = urlparse(url).netloc.replace("www.", "").lower()
                    except Exception:
                        host = ""
                    if host and host in text:
                        return True
            except Exception:
                pass
            await asyncio.sleep(0.5)
            waited += 0.5
        return False

    async def _post_once(self, page: Page, group_url: str) -> dict[str, Any]:
        auto = await self._load_automobile()
        await page.goto(group_url, wait_until="domcontentloaded", timeout=self.config.timeout_ms)
        await page.wait_for_load_state("domcontentloaded")
        await page.wait_for_timeout(3000)

        if self._looks_redirected(page.url):
            raise RuntimeError(f"Facebook redirected away from the group page: {page.url}")

        composer = await self._find_composer(page)
        if composer is None:
            raise RuntimeError(
                f"Could not find the Facebook group post composer on {page.url}. "
                "You may not be logged in, may not have posting permission, or Facebook changed the UI."
            )

        try:
            await composer.scroll_into_view_if_needed(timeout=self.config.timeout_ms)
        except Exception:
            pass
        try:
            await composer.click(timeout=8000)
        except Exception:
            box = await composer.bounding_box()
            if box:
                await page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
            else:
                raise
        await page.wait_for_timeout(1500)

        dialog = page.locator("div[role='dialog']").last
        try:
            await dialog.wait_for(state="visible", timeout=self.config.timeout_ms)
        except Exception:
            pass

        textbox = dialog.locator("div[role='textbox'][contenteditable='true'], div[role='textbox']").first
        caption = self.build_caption(auto)
        image_urls = [
            url.strip()
            for url in self.image_url_block(auto).splitlines()
            if url.strip()
        ]
        files: list[str] = []

        if image_urls:
            baseline = await self._preview_count(dialog)
            self.logger.info("Pasting %s image URLs first for Facebook preview.", len(image_urls))
            await self._paste_text(textbox, "\n".join(image_urls))
            preview_ok = await self._wait_for_url_preview(dialog, image_urls, baseline)
            if not preview_ok:
                self.logger.warning("Image URL preview did not appear. Falling back to file upload.")
                files = await ImageHandler(page, output_dir=self.config.temp_dir).upload_images(auto.get_all_image_urls())
                if files:
                    previews = await ImageHandler(page, output_dir=self.config.temp_dir).wait_for_preview()
                    self.logger.info("Facebook uploaded image previews detected=%s", previews)
            await self._append_text(textbox, f"\n\n{caption}")
        else:
            await self._paste_text(textbox, caption)

        publish_button = dialog.get_by_role("button", name="Post")
        if await publish_button.count():
            await publish_button.first.click()
        else:
            share_button = dialog.get_by_role("button", name="Share")
            if await share_button.count():
                await share_button.first.click()

        await page.wait_for_timeout(self.config.facebook_publish_wait_ms)
        await await_idle(page, timeout_ms=self.config.timeout_ms)
        return {"success": True, "group_url": group_url, "post_url": page.url, "files": files}
