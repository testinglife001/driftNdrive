from __future__ import annotations

import asyncio
import tempfile
from io import BytesIO
from pathlib import Path
from typing import Iterable

import requests
from PIL import Image
from playwright.async_api import Locator, Page

from .helpers import ensure_dir, normalize_image_urls, safe_filename

try:
    import aiofiles
except Exception:  # pragma: no cover
    aiofiles = None


async def _download_bytes(url: str, timeout: int = 45) -> bytes:
    def _fetch():
        resp = requests.get(url, timeout=timeout, stream=True, headers={"User-Agent": "Mozilla/5.0"})
        resp.raise_for_status()
        return resp.content

    return await asyncio.to_thread(_fetch)


async def download_and_prepare_image(url: str, output_dir: str | Path) -> str:
    output_dir = ensure_dir(Path(output_dir))
    raw = await _download_bytes(url)
    image = Image.open(BytesIO(raw)).convert("RGB")
    buffer = BytesIO()
    image.save(buffer, format="JPEG", quality=90, optimize=True)
    buffer.seek(0)

    filename = safe_filename(url.split("?")[0].split("/")[-1] or "image") + ".jpg"
    out_path = output_dir / filename
    data = buffer.read()
    if aiofiles is not None:
        async with aiofiles.open(out_path, "wb") as fh:  # type: ignore[union-attr]
            await fh.write(data)
    else:
        await asyncio.to_thread(out_path.write_bytes, data)
    return str(out_path)


async def prepare_upload_files(
    image_urls: Iterable[str],
    max_images: int = 12,
    output_dir: str | Path | None = None,
) -> list[str]:
    if not output_dir:
        output_dir = Path(tempfile.mkdtemp(prefix="automobile_uploads_"))
    prepared: list[str] = []
    for url in normalize_image_urls(image_urls)[:max_images]:
        try:
            prepared.append(await download_and_prepare_image(url, output_dir))
        except Exception:
            continue
    return prepared


class ImageHandler:
    def __init__(self, page: Page, output_dir: str | Path | None = None):
        self.page = page
        self.output_dir = Path(output_dir or tempfile.mkdtemp(prefix="automobile_uploads_"))

    async def upload_images(self, image_urls: Iterable[str], upload_locator: Locator | None = None) -> list[str]:
        files = await prepare_upload_files(image_urls, output_dir=self.output_dir)
        if not files:
            return []
        await self._set_files(upload_locator, files)
        await self.page.wait_for_timeout(1800)
        return files

    async def _locator_accepts_multiple(self, locator: Locator) -> bool:
        try:
            multiple = await locator.get_attribute("multiple")
            return multiple is not None
        except Exception:
            return False

    async def _set_files(self, upload_locator: Locator | None, files: list[str]) -> None:
        candidate_files = list(files)
        if upload_locator is not None:
            try:
                if not await self._locator_accepts_multiple(upload_locator) and len(candidate_files) > 1:
                    candidate_files = candidate_files[:1]
                await upload_locator.set_input_files(candidate_files)
                return
            except Exception:
                pass

        inputs = [
            self.page.locator('input[type="file"]'),
            self.page.locator('input[accept*="image" i]'),
        ]
        for locator in inputs:
            try:
                if await locator.count():
                    first = locator.first
                    if not await self._locator_accepts_multiple(first) and len(candidate_files) > 1:
                        candidate_files = candidate_files[:1]
                    await first.set_input_files(candidate_files)
                    return
            except Exception:
                continue

        fallback = self.page.locator('input[type="file"]').first
        if not await self._locator_accepts_multiple(fallback) and len(candidate_files) > 1:
            candidate_files = candidate_files[:1]
        await fallback.set_input_files(candidate_files)

    async def wait_for_preview(self, timeout_ms: int = 12_000) -> bool:
        candidates = [
            self.page.locator("img"),
            self.page.locator('[data-testid*="preview" i]'),
            self.page.locator('[aria-label*="preview" i]'),
            self.page.locator('[class*="preview" i]'),
        ]
        deadline = asyncio.get_event_loop().time() + (timeout_ms / 1000.0)
        while asyncio.get_event_loop().time() < deadline:
            for locator in candidates:
                try:
                    if await locator.count() > 0:
                        return True
                except Exception:
                    continue
            await self.page.wait_for_timeout(300)
        return False
