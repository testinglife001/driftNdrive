from __future__ import annotations

from datetime import datetime
from pathlib import Path

from playwright.async_api import Page

from .helpers import ensure_dir, safe_filename


async def capture_failure(
    page: Page,
    root_dir: Path,
    name: str,
    capture_html: bool = True,
    capture_screenshot: bool = True,
) -> dict[str, str]:
    root_dir = ensure_dir(root_dir)
    stamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    base = safe_filename(name)
    result: dict[str, str] = {}

    if capture_screenshot:
        screenshot_path = root_dir / f"{base}_{stamp}.png"
        await page.screenshot(path=str(screenshot_path), full_page=True)
        result["screenshot"] = str(screenshot_path)

    if capture_html:
        html_path = root_dir / f"{base}_{stamp}.html"
        html_path.write_text(await page.content(), encoding="utf-8")
        result["html"] = str(html_path)

    return result


async def capture_dom_snapshot(page: Page, root_dir: Path, name: str) -> dict[str, str]:
    return await capture_failure(page, root_dir, name, capture_html=True, capture_screenshot=True)

