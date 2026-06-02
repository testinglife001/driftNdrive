from __future__ import annotations

from playwright.async_api import Page

from .dynamic_wait import wait_for_ajax_idle


async def await_idle(page: Page, timeout_ms: int = 12_000) -> None:
    await wait_for_ajax_idle(page, timeout_ms=timeout_ms)

