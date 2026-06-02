"""
Playwright Stealth Bot for FB Group Posting.
Merges human-like behavior with anti-detection measures.
"""
import asyncio
import random
import logging
from datetime import datetime
from pathlib import Path
from typing import Optional, List, Dict

try:
    from playwright.async_api import async_playwright, Page, Browser, BrowserContext
    from playwright_stealth import stealth_async
except ImportError:
    async_playwright = None
    stealth_async = None

from django.conf import settings
from django.utils import timezone

from ..models_groups import FbAccount, FbGroup, CarGroupPost, GroupComplianceLog, PostStatus

logger = logging.getLogger(__name__)


class FBGroupStealthBot:
    """
    Stealth bot using Playwright + playwright-stealth.
    Features:
    - Human-like mouse movements
    - Random delays between posts
    - Fingerprint randomization
    - Session persistence
    - Proxy support
    """

    def __init__(self, account: Optional[FbAccount] = None):
        self.account = account
        self.browser: Optional[Browser] = None
        self.context: Optional[BrowserContext] = None
        self.page: Optional[Page] = None
        self.playwright = None
        self.is_running = False

    async def initialize(self):
        """Initialize browser with stealth settings."""
        if async_playwright is None:
            raise ImportError("playwright and playwright-stealth required. Run: pip install playwright playwright-stealth")

        self.playwright = await async_playwright().start()

        # Browser arguments for stealth
        args = [
            "--disable-blink-features=AutomationControlled",
            "--disable-features=IsolateOrigins,site-per-process",
            "--disable-site-isolation-trials",
            "--disable-web-security",
            "--disable-dev-shm-usage",
            "--no-sandbox",
        ]

        # Proxy configuration
        proxy = None
        if self.account and self.account.proxy_url:
            proxy = {"server": self.account.proxy_url}

        # Launch browser
        self.browser = await self.playwright.chromium.launch(
            headless=False,  # Headful is more human-like
            args=args,
            proxy=proxy,
        )

        # Context with randomized viewport and locale
        viewport = self._random_viewport()
        self.context = await self.browser.new_context(
            viewport=viewport,
            locale="en-US",
            timezone_id="Asia/Dhaka",
            geolocation={"latitude": 23.8103, "longitude": 90.4125},  # Dhaka
            permissions=["geolocation"],
            color_scheme="light",
        )

        # Apply stealth
        self.page = await self.context.new_page()
        if stealth_async:
            await stealth_async(self.page)

        # Load session state if available
        if self.account and self.account.session_path:
            session_file = Path(self.account.session_path)
            if session_file.exists():
                try:
                    with open(session_file, "r") as f:
                        import json
                        state = json.load(f)
                    await self.context.add_cookies(state.get("cookies", []))
                    logger.info(f"Loaded session for account {self.account.name}")
                except Exception as e:
                    logger.warning(f"Failed to load session: {e}")

        self.is_running = True
        logger.info("Stealth bot initialized")

    def _random_viewport(self):
        """Generate random viewport dimensions."""
        viewports = [
            {"width": 1920, "height": 1080},
            {"width": 1366, "height": 768},
            {"width": 1536, "height": 864},
            {"width": 1440, "height": 900},
            {"width": 1280, "height": 720},
        ]
        return random.choice(viewports)

    async def human_mouse_move(self, target_x: int, target_y: int, duration: float = 0.5):
        """Move mouse with human-like bezier curve."""
        if not self.page:
            return
        current = await self.page.evaluate("() => ({ x: window.mouseX || 0, y: window.mouseY || 0 })")
        start_x, start_y = current.get("x", 0), current.get("y", 0)

        steps = int(duration * 60)  # 60fps
        for i in range(steps):
            t = i / steps
            # Simple easing
            ease = t * t * (3 - 2 * t)
            x = int(start_x + (target_x - start_x) * ease)
            y = int(start_y + (target_y - start_y) * ease)
            await self.page.mouse.move(x, y)
            await asyncio.sleep(1 / 60)

    async def random_delay(self, min_seconds: float = 2, max_seconds: float = 5):
        """Random delay to mimic human thinking time."""
        delay = random.uniform(min_seconds, max_seconds)
        await asyncio.sleep(delay)

    async def navigate_to_group(self, group_url: str):
        """Navigate to group page with human-like delays."""
        if not self.page:
            raise RuntimeError("Bot not initialized")

        logger.info(f"Navigating to {group_url}")
        await self.page.goto(group_url, wait_until="domcontentloaded")
        await self.random_delay(3, 7)

        # Scroll a bit to seem human
        await self.page.evaluate("""
            () => {
                window.scrollTo(0, Math.random() * 300);
            }
        """)
        await self.random_delay(1, 3)

    async def post_to_group(self, group: FbGroup, post: CarGroupPost):
        """
        Post to a single group using stealth methods.
        Fills the composer but does NOT auto-click Post.
        Returns dict with status.
        """
        try:
            await self.navigate_to_group(group.url)

            # Find and click "Write something" trigger
            trigger_selectors = [
                'div[role="button"][tabindex="0"]',
                'div[aria-label*="Write something"]',
                'div[aria-label*="Create a public post"]',
            ]

            trigger = None
            for selector in trigger_selectors:
                trigger = await self.page.query_selector(selector)
                if trigger:
                    break

            if not trigger:
                return {"success": False, "error": "Could not find post trigger"}

            await trigger.click()
            await self.random_delay(2, 4)

            # Find textbox
            textbox_selectors = [
                'div[contenteditable="true"][role="textbox"]',
                'div[aria-label*="Write something"]',
                'div[data-lexical-editor="true"]',
            ]

            textbox = None
            for selector in textbox_selectors:
                textbox = await self.page.query_selector(selector)
                if textbox:
                    break

            if not textbox:
                return {"success": False, "error": "Could not find textbox"}

            # Type caption with human-like delays
            caption = post.caption_variation
            await textbox.click()
            await self.random_delay(0.5, 1)

            for char in caption:
                await textbox.type(char, delay=random.randint(30, 80))
                if char in ['.', '!', '?', '\n']:
                    await self.random_delay(0.3, 0.8)

            await self.random_delay(2, 3)

            # Upload images if available
            if post.image_urls:
                await self._upload_images(post.image_urls)

            # Do NOT click Post - this is Draft & Assist
            # Just leave the composer filled for human review
            return {
                "success": True,
                "status": "draft_filled",
                "message": "Composer filled. Waiting for human to click Post.",
            }

        except Exception as e:
            logger.error(f"Error posting to group: {e}")
            return {"success": False, "error": str(e)}

    async def _upload_images(self, image_urls: List[str]):
        """Upload images to the post composer."""
        try:
            # Click photo/video button
            photo_btn = await self.page.query_selector('div[aria-label*="Photo/video"]')
            if photo_btn:
                await photo_btn.click()
                await self.random_delay(2, 3)

            # Find file input
            file_input = await self.page.query_selector('input[type="file"][accept*="image"]')
            if file_input and image_urls:
                # Download images locally then upload
                import tempfile
                import aiohttp

                temp_files = []
                for url in image_urls[:5]:  # Max 5 images
                    try:
                        async with aiohttp.ClientSession() as session:
                            async with session.get(url) as response:
                                if response.status == 200:
                                    content = await response.read()
                                    suffix = Path(url).suffix or ".jpg"
                                    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as f:
                                        f.write(content)
                                        temp_files.append(f.name)
                    except Exception as e:
                        logger.warning(f"Failed to download image {url}: {e}")

                if temp_files:
                    await file_input.set_input_files(temp_files)
                    await self.random_delay(5, 8)  # Wait for upload

                    # Cleanup temp files
                    for f in temp_files:
                        try:
                            Path(f).unlink()
                        except Exception:
                            pass

        except Exception as e:
            logger.warning(f"Image upload failed: {e}")

    async def detect_rate_limit(self) -> bool:
        """Detect if FB has shown a rate limit or checkpoint page."""
        if not self.page:
            return False

        rate_limit_indicators = [
            "temporarily blocked",
            "rate limit",
            "checkpoint",
            "suspicious activity",
            "confirm your identity",
            "your account has been locked",
        ]

        content = await self.page.content()
        content_lower = content.lower()

        for indicator in rate_limit_indicators:
            if indicator in content_lower:
                logger.warning(f"Rate limit detected: {indicator}")
                return True

        return False

    async def save_session(self):
        """Save current browser session for reuse."""
        if not self.context or not self.account:
            return

        try:
            cookies = await self.context.cookies()
            state = {"cookies": cookies, "saved_at": timezone.now().isoformat()}

            session_file = Path(self.account.session_path)
            session_file.parent.mkdir(parents=True, exist_ok=True)

            import json
            with open(session_file, "w") as f:
                json.dump(state, f)

            logger.info(f"Session saved for account {self.account.name}")
        except Exception as e:
            logger.warning(f"Failed to save session: {e}")

    async def close(self):
        """Clean up browser resources."""
        if self.context:
            await self.save_session()
            await self.context.close()
        if self.browser:
            await self.browser.close()
        if self.playwright:
            await self.playwright.stop()
        self.is_running = False
        logger.info("Stealth bot closed")


class FBGroupBotManager:
    """Manager for running the stealth bot with account rotation."""

    @classmethod
    async def process_draft(cls, draft_id: int):
        """Process a single draft with stealth bot."""
        from .account_manager import AccountManager

        draft = await cls._get_draft(draft_id)
        if not draft:
            logger.error(f"Draft {draft_id} not found")
            return

        account = AccountManager.get_available_account()
        if not account:
            logger.error("No available accounts")
            draft.status = PostStatus.FAILED
            draft.error_message = "No available accounts"
            await cls._save_draft(draft)
            return

        bot = FBGroupStealthBot(account=account)
        try:
            await bot.initialize()

            result = await bot.post_to_group(draft.group, draft)

            if await bot.detect_rate_limit():
                account.record_failure("Rate limit detected")
                draft.status = PostStatus.RATE_LIMITED
                draft.error_message = "Rate limit detected by Facebook"
                GroupComplianceLog.objects.create(
                    group=draft.group,
                    account=account,
                    event_type="rate_limit_detected",
                    details={"draft_id": draft_id},
                )
            elif result["success"]:
                draft.status = PostStatus.ASSIST_READY
                draft.processed_by = account.name
                account.record_success()
            else:
                account.record_failure(result.get("error", "Unknown"))
                draft.status = PostStatus.FAILED
                draft.error_message = result.get("error", "Unknown error")

            await cls._save_draft(draft)

        except Exception as e:
            logger.error(f"Bot error: {e}")
            account.record_failure(str(e))
            draft.status = PostStatus.FAILED
            draft.error_message = str(e)
            await cls._save_draft(draft)
        finally:
            await bot.close()

    @classmethod
    def process_draft_sync(cls, draft_id: int):
        """Synchronous wrapper for process_draft."""
        asyncio.run(cls.process_draft(draft_id))

    @classmethod
    async def _get_draft(cls, draft_id: int):
        """Async-safe draft fetch."""
        # Django ORM is sync, so we use sync_to_async
        from asgiref.sync import sync_to_async
        try:
            return await sync_to_async(CarGroupPost.objects.select_related("group", "car").get)(pk=draft_id)
        except CarGroupPost.DoesNotExist:
            return None

    @classmethod
    async def _save_draft(cls, draft):
        """Async-safe draft save."""
        from asgiref.sync import sync_to_async
        await sync_to_async(draft.save)()

