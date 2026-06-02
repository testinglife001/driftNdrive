from __future__ import annotations

from playwright.async_api import Locator, Page


async def wait_for_page_ready(page: Page, timeout_ms: int = 45_000) -> None:
    await page.wait_for_load_state("domcontentloaded", timeout=timeout_ms)
    try:
        await page.wait_for_load_state("networkidle", timeout=timeout_ms)
    except Exception:
        pass
    try:
        await page.wait_for_function("() => document.readyState !== 'loading' && !!document.body", timeout=timeout_ms)
    except Exception:
        pass


async def wait_for_visible(locator: Locator, timeout_ms: int = 12_000) -> None:
    await locator.wait_for(state="visible", timeout=timeout_ms)


async def wait_for_enabled(locator: Locator, timeout_ms: int = 12_000) -> None:
    await locator.wait_for(state="attached", timeout=timeout_ms)
    await locator.evaluate("el => !el.disabled")


async def wait_for_ajax_idle(page: Page, timeout_ms: int = 12_000) -> None:
    try:
        await page.wait_for_function(
            "() => window.__automationPendingRequests === 0 && document.readyState !== 'loading'",
            timeout=timeout_ms,
        )
    except Exception:
        try:
            await page.wait_for_load_state("networkidle", timeout=timeout_ms)
        except Exception:
            pass

