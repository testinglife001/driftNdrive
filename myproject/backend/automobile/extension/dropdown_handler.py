from __future__ import annotations

from playwright.async_api import Locator, Page

from .helpers import normalize_text


async def choose_dropdown_value(page: Page, locator: Locator, value: str, timeout_ms: int = 12_000) -> bool:
    if not value:
        return False

    try:
        tag_name = await locator.evaluate("el => el.tagName.toLowerCase()")
    except Exception:
        tag_name = ""

    if tag_name == "select":
        try:
            await locator.select_option(label=value)
            return True
        except Exception:
            try:
                await locator.select_option(value=value)
                return True
            except Exception:
                pass

    try:
        input_type = await locator.evaluate("(el) => (el.getAttribute('type') || '').toLowerCase()")
        if input_type in {"radio", "checkbox"}:
            await locator.click(timeout=timeout_ms)
            return True
    except Exception:
        pass

    await locator.click(timeout=timeout_ms)
    await page.wait_for_timeout(250)

    search_candidates = [
        page.locator('input[type="search"]'),
        page.locator('input[role="combobox"]'),
        page.locator('input[placeholder*="Search" i]'),
        page.locator('input[aria-label*="search" i]'),
    ]
    for search in search_candidates:
        try:
            if await search.count():
                await search.first.fill(value)
                break
        except Exception:
            continue

    options = page.get_by_role("option")
    count = await options.count()
    value_norm = normalize_text(value)
    for idx in range(count):
        option = options.nth(idx)
        try:
            text = normalize_text(await option.inner_text())
            if value_norm in text or text in value_norm:
                await option.click()
                return True
        except Exception:
            continue

    try:
        await page.keyboard.press("Enter")
        return True
    except Exception:
        return False

