from __future__ import annotations

import asyncio
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from asgiref.sync import sync_to_async

from automobile.models import Automobile, AutomationLog, AutomationStatus, AutomationType

from .ajax_handler import await_idle
from .base_browser import BrowserSession
from .config import BrowserAutomationConfig
from .dom_detector import DOMDetector, DetectedField
from .dropdown_handler import choose_dropdown_value
from .dynamic_wait import wait_for_page_ready
from .field_injector import ensure_field, inject_file_field
from .field_sequence import AUTOMATION_FIELD_SEQUENCE, FieldSpec
from .helpers import coerce_vehicle_type, format_price, normalize_image_urls
from .image_handler import ImageHandler
from .logger import get_logger
from .retry_engine import async_retry
from .screenshot_manager import capture_failure


@dataclass
class StepResult:
    field: str
    found: bool
    filled: bool
    kind: str
    evidence: str


class AutomobileFormAutomator:
    FIELD_ORDER = [spec.key for spec in AUTOMATION_FIELD_SEQUENCE]

    def __init__(self, automobile_id: int, config: BrowserAutomationConfig | None = None):
        self.automobile_id = int(automobile_id)
        self.config = config or BrowserAutomationConfig()
        self.logger = get_logger(log_dir=self.config.log_dir)
        self.automobile: Automobile | None = None
        self.page = None
        self.detector: DOMDetector | None = None
        self.target_url: str = self.config.target_url

    def log(
        self,
        status: str,
        message: str,
        field: str = "",
        payload: dict[str, Any] | None = None,
        result: dict[str, Any] | None = None,
    ) -> None:
        if self.automobile is not None:
            AutomationLog.objects.create(
                automobile=self.automobile,
                automation_type=AutomationType.MARKETPLACE_LISTING,
                status=getattr(AutomationStatus, status.upper(), AutomationStatus.PENDING),
                target=self.target_url or self.config.target_url,
                message=message,
                payload=payload or {},
                result=result or {},
            )
        self.logger.bind(field=field).info(message)

    def build_payload(self) -> dict[str, Any]:
        assert self.automobile is not None
        auto = self.automobile
        return {
            "vehicle_type": coerce_vehicle_type(auto.vehicle_type or "Car"),
            "location": auto.location or "Dhaka, Bangladesh",
            "year": str(auto.year or ""),
            "make": auto.make or "",
            "model": auto.model or "",
            "mileage": auto.mileage or "",
            "body_type": auto.body_type or "Small Car",
            "condition": auto.condition or "Excellent",
            "price": format_price(auto.price).replace("BDT ", ""),
            "fuel_type": auto.fuel_type or "Petrol",
            "transmission": auto.transmission or "Automatic",
            "description": auto.description or "",
            "photos": normalize_image_urls(auto.get_all_image_urls()),
        }

    def run(self, target_url: str | None = None) -> dict[str, Any]:
        return asyncio.run(self.run_async(target_url=target_url))

    async def run_async(self, target_url: str | None = None) -> dict[str, Any]:
        self.automobile = await sync_to_async(Automobile.objects.get)(pk=self.automobile_id)
        url = target_url or self.config.target_url
        if not url:
            raise ValueError("A target URL is required for form automation.")
        self.target_url = url

        async with BrowserSession(self.config) as session:
            self.page = await session.open(url)
            self.detector = DOMDetector(self.page)
            await wait_for_page_ready(self.page, timeout_ms=self.config.timeout_ms)
            results = []
            for spec in AUTOMATION_FIELD_SEQUENCE:
                results.append(await self._fill_field(spec))
                await await_idle(self.page, timeout_ms=self.config.timeout_ms)
            results.append(await self._finalize_form())
            self.log("success", "Automation completed successfully", result={"results": results})
            return {"success": True, "results": results, "url": self.page.url}

    async def _fill_field(self, spec: FieldSpec) -> dict[str, Any]:
        value = self.build_payload()[spec.key]

        async def _attempt():
            return await self._fill_field_once(spec, value)

        try:
            return await async_retry(
                _attempt,
                attempts=self.config.retry_count,
                delay_ms=self.config.retry_delay_ms,
            )
        except Exception as exc:
            assert self.page is not None
            artifact = await capture_failure(
                self.page,
                Path(self.config.screenshot_dir),
                f"{spec.key}_failure",
                capture_html=self.config.capture_html_on_failure,
                capture_screenshot=self.config.capture_screenshot_on_failure,
            )
            self.log("failed", str(exc), field=spec.key, result={"artifacts": artifact})
            return {"field": spec.key, "success": False, "error": str(exc), "artifacts": artifact}

    async def _fill_field_once(self, spec: FieldSpec, value: Any) -> dict[str, Any]:
        assert self.page is not None
        assert self.detector is not None

        detected: DetectedField = await self.detector.find_field(spec.key, spec=spec)
        locator = detected.locator
        if locator is None and self.config.allow_injection and spec.injected_if_missing:
            await ensure_field(self.page, spec.key, spec.label, kind=spec.kind, options=list(spec.value_options))
            self.detector = DOMDetector(self.page)
            detected = await self.detector.find_field(spec.key, spec=spec)
            locator = detected.locator

        if spec.key == "photos":
            return await self._fill_photos()

        if locator is None:
            raise RuntimeError(f"Unable to detect field: {spec.key}")

        await locator.scroll_into_view_if_needed()
        await self._apply_value(locator, spec, value)
        await self._validate_value(locator, spec, value)

        if spec.key == "make":
            await self.page.wait_for_timeout(900)
            self.detector = DOMDetector(self.page)

        if spec.key == "model":
            await self.page.wait_for_timeout(600)

        self.log("success", f"Filled {spec.key}", field=spec.key, result={"value": value})
        return {
            "field": spec.key,
            "success": True,
            "found": True,
            "kind": detected.kind,
            "confidence": detected.confidence,
            "evidence": detected.evidence,
        }

    async def _apply_value(self, locator, spec: FieldSpec, value: Any) -> None:
        text = "" if value is None else str(value)
        kind = spec.kind
        if kind == "files":
            return
        if kind == "choice":
            await choose_dropdown_value(self.page, locator, text, timeout_ms=self.config.timeout_ms)
            return
        if spec.key == "description":
            try:
                await locator.fill(text)
            except Exception:
                await locator.click()
                await locator.type(text, delay=25)
            return
        try:
            await locator.fill(text)
        except Exception:
            await locator.click()
            await locator.press("Control+A")
            await locator.type(text, delay=35)
        try:
            await locator.evaluate(
                """
                (el, value) => {
                    const prototype = Object.getPrototypeOf(el);
                    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value');
                    if (descriptor && descriptor.set) {
                        descriptor.set.call(el, value);
                    } else {
                        el.value = value;
                    }
                    el.dispatchEvent(new Event('input', { bubbles: true }));
                    el.dispatchEvent(new Event('change', { bubbles: true }));
                    el.dispatchEvent(new Event('blur', { bubbles: true }));
                }
                """,
                text,
            )
        except Exception:
            pass

    async def _validate_value(self, locator, spec: FieldSpec, value: Any) -> None:
        text = "" if value is None else str(value)
        if spec.kind == "choice":
            return
        try:
            actual = await locator.input_value()
            if text and actual and text.strip() not in actual:
                await locator.fill(text)
        except Exception:
            try:
                actual = await locator.inner_text()
                if text and text not in actual:
                    await locator.fill(text)
            except Exception:
                pass

    async def _fill_photos(self) -> dict[str, Any]:
        assert self.page is not None
        image_urls = normalize_image_urls(self.automobile.get_all_image_urls() if self.automobile else [])
        if not image_urls:
            return {"field": "photos", "success": True, "skipped": True}

        upload = await self.detector.find_upload_input() if self.detector else DetectedField(None, None, "file", 0.0, "not_found")
        if upload.locator is None and self.config.allow_injection:
            await inject_file_field(self.page, "photos")
            self.detector = DOMDetector(self.page)
            upload = await self.detector.find_upload_input()

        if upload.locator is None:
            raise RuntimeError("Photo upload field not detected.")

        handler = ImageHandler(self.page, output_dir=self.config.temp_dir)
        files = await handler.upload_images(image_urls[: self.config.max_upload_images], upload_locator=upload.locator)
        preview_ok = await handler.wait_for_preview()
        self.log("success", "Uploaded photos", field="photos", result={"count": len(files), "preview": preview_ok})
        return {"field": "photos", "success": True, "count": len(files), "preview": preview_ok, "files": files}

    async def _finalize_form(self) -> dict[str, Any]:
        assert self.page is not None

        action_selectors = [
            "button:has-text('Submit')",
            "button:has-text('Publish')",
            "button:has-text('Post')",
            "button:has-text('List item')",
            "button:has-text('Continue')",
            "button:has-text('Next')",
            "button:has-text('Save')",
            "button:has-text('Review')",
            "button:has-text('Done')",
            "[role='button']:has-text('Submit')",
            "[role='button']:has-text('Publish')",
            "[role='button']:has-text('Post')",
            "[role='button']:has-text('List item')",
            "[role='button']:has-text('Continue')",
            "[role='button']:has-text('Next')",
            "[role='button']:has-text('Save')",
            "[role='button']:has-text('Review')",
            "[role='button']:has-text('Done')",
        ]

        for selector in action_selectors:
            try:
                locator = self.page.locator(selector).first
                if not await locator.count():
                    continue
                if not await locator.is_visible():
                    continue
                await locator.scroll_into_view_if_needed()
                await locator.click(timeout=self.config.timeout_ms)
                await self.page.wait_for_timeout(2500)
                await await_idle(self.page, timeout_ms=self.config.timeout_ms)
                self.log("success", "Final action button clicked", field="finalize", result={"selector": selector})
                return {"field": "finalize", "success": True, "clicked": selector, "url": self.page.url}
            except Exception:
                continue

        self.log("success", "No final action button found", field="finalize")
        return {"field": "finalize", "success": True, "clicked": ""}


async def fill_automobile_form(automobile_id: int, target_url: str, config: BrowserAutomationConfig | None = None) -> dict[str, Any]:
    automator = AutomobileFormAutomator(automobile_id, config=config)
    return await automator.run_async(target_url=target_url)
