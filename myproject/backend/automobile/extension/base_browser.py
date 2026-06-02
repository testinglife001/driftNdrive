from __future__ import annotations

from contextlib import suppress
from pathlib import Path
from typing import Any

from django.conf import settings
from playwright.async_api import Browser, BrowserContext, Page, Playwright, async_playwright

from .anti_detection import apply_anti_detection
from .config import BrowserAutomationConfig
from .logger import get_logger
from .playwright_helpers import browser_launch_args, get_user_agent, viewport


class BrowserSession:
    def __init__(self, config: BrowserAutomationConfig | None = None):
        self.config = config or BrowserAutomationConfig()
        self.playwright: Playwright | None = None
        self.context: BrowserContext | None = None
        self.browser: Browser | None = None
        self.logger = get_logger(log_dir=self.config.log_dir)

    async def __aenter__(self):
        await self.start()
        return self

    async def __aexit__(self, exc_type, exc, tb):
        await self.close()

    async def start(self) -> "BrowserSession":
        if self.playwright:
            return self

        self.config.user_data_dir.mkdir(parents=True, exist_ok=True)
        self.config.storage_state_path.parent.mkdir(parents=True, exist_ok=True)
        self.config.temp_dir.mkdir(parents=True, exist_ok=True)

        self.playwright = await async_playwright().start()
        executable_path = self.config.browser_executable_path or None
        user_agent = get_user_agent(self.config.user_agent)
        launch_args = browser_launch_args()

        if self.config.persistent_context and self.config.reuse_session:
            profile_dir = self.config.profile_path or str(self.config.user_data_dir)
            self.context = await self.playwright.chromium.launch_persistent_context(
                user_data_dir=profile_dir,
                headless=self.config.headless,
                executable_path=executable_path,
                channel=self.config.browser_channel or None,
                args=launch_args,
                locale=self.config.locale,
                timezone_id=self.config.timezone_id,
                viewport=viewport(),
                user_agent=user_agent,
                ignore_https_errors=True,
                accept_downloads=True,
                slow_mo=self.config.slow_mo_ms or None,
            )
        else:
            self.browser = await self.playwright.chromium.launch(
                headless=self.config.headless,
                executable_path=executable_path,
                channel=self.config.browser_channel or None,
                args=launch_args,
                slow_mo=self.config.slow_mo_ms or None,
            )
            context_kwargs: dict[str, Any] = {
                "viewport": viewport(),
                "user_agent": user_agent,
                "locale": self.config.locale,
                "timezone_id": self.config.timezone_id,
                "ignore_https_errors": True,
                "accept_downloads": True,
            }
            storage_state_path = self._resolve_storage_state_path()
            if self.config.reuse_session and storage_state_path:
                context_kwargs["storage_state"] = str(storage_state_path)
            self.context = await self.browser.new_context(**context_kwargs)

        if self.context is None:
            raise RuntimeError("Failed to create browser context.")

        await apply_anti_detection(self.context)
        self.context.set_default_timeout(self.config.timeout_ms)
        self.context.set_default_navigation_timeout(self.config.timeout_ms)
        self.logger.info("Browser session started")
        return self

    def _resolve_storage_state_path(self) -> Path | None:
        candidates = [
            self.config.storage_state_path,
            Path(getattr(settings, "BASE_DIR", Path.cwd())).parent / "scraper" / "fb_state.json",
            Path(getattr(settings, "BASE_DIR", Path.cwd())) / "fb_state.json",
        ]
        for candidate in candidates:
            try:
                if candidate and Path(candidate).exists():
                    return Path(candidate)
            except Exception:
                continue
        return None

    async def new_page(self) -> Page:
        if not self.context:
            raise RuntimeError("BrowserSession has not been started.")
        page = await self.context.new_page()
        page.set_default_timeout(self.config.timeout_ms)
        page.set_default_navigation_timeout(self.config.timeout_ms)
        return page

    async def open(self, url: str | None = None) -> Page:
        page = await self.new_page()
        if url:
            await page.goto(url, wait_until="domcontentloaded", timeout=self.config.timeout_ms)
        return page

    async def save_state(self) -> None:
        if self.context and self.config.storage_state_path:
            try:
                self.config.storage_state_path.parent.mkdir(parents=True, exist_ok=True)
                await self.context.storage_state(path=str(self.config.storage_state_path))
            except Exception as exc:
                self.logger.warning("Skipping storage state save: %s", exc)

    async def close(self) -> None:
        if self.context:
            with suppress(Exception):
                await self.save_state()
            await self.context.close()
            self.context = None
        if self.browser:
            await self.browser.close()
            self.browser = None
        if self.playwright:
            await self.playwright.stop()
            self.playwright = None
