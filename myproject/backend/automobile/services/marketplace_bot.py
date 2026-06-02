"""
Playwright-based stealth bot for Facebook Marketplace vehicle listing.
Adapted from stealth_bot.py for Marketplace-specific flows.
"""
import os
import time
import random
import re
import tempfile
from contextlib import suppress
from pathlib import Path
from typing import Iterable
import requests
from django.conf import settings
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout
from playwright_stealth import stealth

from .delay import human_delay, post_delay, long_break
from .media_helper import download_and_compress_image
from .account_manager import get_account
from ..models_marketplace import MarketplaceListing, MarketplaceListingStatus

# Marketplace create URL
MARKETPLACE_CREATE_URL = "https://www.facebook.com/marketplace/create/vehicle/"

# Selector strategies for each field (multiple fallback selectors)
SELECTORS = {
    "title": [
        'label:has-text("Title") + input',
        'input[placeholder*="Title"]',
        'input[name="title"]',
        'input[aria-label*="title" i]',
    ],
    "price": [
        'label:has-text("Price") + input',
        'input[placeholder*="Price"]',
        'input[name="price"]',
        'input[aria-label*="price" i]',
    ],
    "description": [
        'label:has-text("Description") + div[contenteditable="true"]',
        'textarea[placeholder*="Description"]',
        'div[contenteditable="true"][aria-label*="description" i]',
        'div[role="textbox"][contenteditable="true"]',
    ],
    "year_dropdown": [
        'label:has-text("Year") + div[role="button"]',
        'label:has-text("Year") + div[tabindex]',
        'div[aria-label*="year" i][role="button"]',
    ],
    "make_dropdown": [
        'label:has-text("Make") + div[role="button"]',
        'label:has-text("Make") + div[tabindex]',
        'div[aria-label*="make" i][role="button"]',
    ],
    "model_dropdown": [
        'label:has-text("Model") + div[role="button"]',
        'label:has-text("Model") + div[tabindex]',
        'div[aria-label*="model" i][role="button"]',
    ],
    "mileage": [
        'label:has-text("Mileage") + input',
        'input[placeholder*="Mileage"]',
        'input[name="mileage"]',
        'input[aria-label*="mileage" i]',
    ],
    "fuel_dropdown": [
        'label:has-text("Fuel Type") + div[role="button"]',
        'label:has-text("Fuel type") + div[role="button"]',
        'div[aria-label*="fuel" i][role="button"]',
    ],
    "transmission_dropdown": [
        'label:has-text("Transmission") + div[role="button"]',
        'div[aria-label*="transmission" i][role="button"]',
    ],
    "color": [
        'label:has-text("Exterior Color") + input',
        'label:has-text("Color") + input',
        'input[placeholder*="Color"]',
        'input[aria-label*="color" i]',
    ],
    "location": [
        'input[placeholder*="Location"]',
        'input[aria-label*="location" i]',
        'input[name="location"]',
    ],
    "photo_upload": [
        'input[type="file"][accept*="image"]',
        'input[accept*="image"]',
    ],
    "next_button": [
        'div[role="button"]:has-text("Next")',
        'button:has-text("Next")',
        'div[aria-label*="next" i][role="button"]',
    ],
    "publish_button": [
        'div[role="button"]:has-text("Publish")',
        'div[role="button"]:has-text("Post")',
        'button:has-text("Publish")',
        'div[aria-label*="publish" i][role="button"]',
    ],
}


def normalize_text(val):
    return re.sub(r"\s+", " ", str(val or "")).strip().lower()


def clean_number(value) -> str:
    text = re.sub(r"[^\d.]", "", str(value or ""))
    if "." in text:
        text = text.split(".", 1)[0]
    return text or "0"


def wait_for_any(page, selectors, timeout=5000):
    deadline = time.monotonic() + (timeout / 1000.0)
    while time.monotonic() < deadline:
        for selector in selectors:
            try:
                locator = page.locator(selector).first
                if locator.count() and locator.is_visible(timeout=300):
                    return locator
            except Exception:
                continue
        human_delay(0.2, 0.4)
    return None


def wait_for_text_candidates(page, texts: Iterable[str], timeout=5000):
    selectors = []
    for text in texts:
        safe = str(text).replace('"', '\\"')
        selectors.extend([
            f'label:has-text("{safe}")',
            f'[aria-label*="{safe}" i]',
            f'[placeholder*="{safe}" i]',
            f'[name*="{safe}" i]',
            f'[id*="{safe}" i]',
            f'[role="combobox"]:has-text("{safe}")',
            f'[role="button"]:has-text("{safe}")',
        ])
    return wait_for_any(page, selectors, timeout=timeout)


def safe_fill(locator, value):
    text = "" if value is None else str(value)
    locator.click(timeout=5000)
    locator.fill(text)
    with suppress(Exception):
        locator.press("Tab")


def safe_contenteditable_fill(page, locator, value):
    text = "" if value is None else str(value)
    locator.click(timeout=5000)
    with suppress(Exception):
        locator.fill(text)
        return
    locator.type(text, delay=random.uniform(20, 40))
    with suppress(Exception):
        page.keyboard.press("Tab")


def publish_verification(page, timeout=10000):
    deadline = time.monotonic() + (timeout / 1000.0)
    while time.monotonic() < deadline:
        url = page.url
        if "/marketplace/item/" in url or "/marketplace/you/" in url:
            return url
        with suppress(Exception):
            content = page.content()
            if content and ("published" in content.lower() or "posted" in content.lower()):
                return url
        human_delay(0.4, 0.7)
    return ""


def is_visible(el):
    if not el:
        return False
    try:
        return el.is_visible(timeout=1200)
    except:
        return False


def human_mouse_move(page, selector):
    """Human-like mouse movement to element."""
    try:
        el = page.locator(selector).first
        box = el.bounding_box()
        if not box:
            return
        steps = 20
        for i in range(steps):
            t = i / steps
            curve_t = t * t * (3.0 - 2.0 * t)
            x = box['x'] + box['width'] * 0.5 + random.uniform(-10, 10) * curve_t
            y = box['y'] + box['height'] * 0.5 + random.uniform(-10, 10) * curve_t
            page.mouse.move(x, y)
            time.sleep(random.uniform(0.01, 0.03))
    except Exception as e:
        print(f"Mouse move error: {e}")


def type_slowly(element, text, min_delay=30, max_delay=60):
    """Type text character by character with human-like delays."""
    for char in text:
        element.type(char, delay=random.uniform(min_delay, max_delay))


def find_element(page, selectors, timeout=5000):
    """Try multiple selectors and return the first visible match."""
    locator = wait_for_any(page, selectors, timeout=timeout)
    if locator is not None:
        return locator
    return None


def handle_dropdown(page, label, value):
    """
    Handle Facebook's custom dropdowns.
    1. Click dropdown trigger
    2. Type value in search box (if available)
    3. Click matching option
    """
    if not value:
        return True

    print(f"📋 Setting {label}: {value}")

    selectors = SELECTORS.get(f"{label}_dropdown", [])
    trigger = find_element(page, selectors, timeout=3500)

    if not trigger:
        trigger = wait_for_text_candidates(page, [label.replace("_", " "), label], timeout=3500)
        if not trigger:
            print(f"⚠️ Dropdown trigger not found for {label}")
            return False

    try:
        # Click to open dropdown
        with suppress(Exception):
            human_mouse_move(page, selectors[0])
        trigger.scroll_into_view_if_needed(timeout=5000)
        trigger.click(timeout=5000)
        human_delay(1, 2)

        # Try to find search input
        search_input = page.locator('div[role="dialog"] input[type="search"], div[role="listbox"] input, input[placeholder*="Search"]').first

        if search_input and is_visible(search_input):
            # Type to search
            search_input.fill(str(value)[:3])  # First 3 chars
            human_delay(1, 2)

        # Find and click matching option
        options = page.locator('[role="dialog"] [role="option"], [role="listbox"] [role="option"], [role="menuitem"], [role="option"]').all()

        value_lower = normalize_text(str(value))

        for option in options:
            with suppress(Exception):
                if not option.is_visible():
                    continue
            text = normalize_text(option.inner_text())
            if value_lower in text or text in value_lower:
                human_mouse_move(page, f'[role="option"]:has-text("{option.inner_text()}")')
                option.click()
                human_delay(1, 2)
                print(f"✅ Selected {label}: {option.inner_text()}")
                return True

        # If no exact match, try clicking first option
        if options:
            with suppress(Exception):
                options[0].click()
            human_delay(1, 2)
            print(f"⚠️ Fallback selected first option for {label}")
            return True

        # Close dropdown with Escape
        page.keyboard.press("Escape")
        return False

    except Exception as e:
        print(f"❌ Dropdown error for {label}: {e}")
        page.keyboard.press("Escape")
        return False


def prepare_images(image_urls, max_images=5):
    """Download and prepare images for upload."""
    files = []
    for url in (image_urls or [])[:max_images]:
        try:
            files.append(download_and_compress_image(url))
        except Exception as e:
            print(f"⚠️ Image download failed: {e}")
    return files if files else None


def _locator_accepts_multiple(locator) -> bool:
    try:
        return bool(locator.get_attribute("multiple"))
    except Exception:
        return False


def unlock_lexical_editor(page, textbox_selector):
    """Unlock Facebook's Lexical editor by simulating input events."""
    try:
        box = page.locator(textbox_selector).first
        if not box:
            return

        box.focus()
        human_delay(0.2, 0.4)

        # Space + backspace nudge
        box.type(" ", delay=10)
        page.keyboard.press("Backspace")
        human_delay(0.4, 0.6)

        # Keyup event
        box.dispatch_event("keyup", {"key": "Backspace", "code": "Backspace"})
        human_delay(0.5, 0.7)
    except Exception as e:
        print(f"Unlock error: {e}")


def create_marketplace_listing(listing_id, headless=False, storage_state=None, profile_path=None):
    """
    Main function to create a Facebook Marketplace vehicle listing.

    Args:
        listing_id: MarketplaceListing ID
        headless: Run browser headless
        storage_state: Path to saved Facebook session

    Returns:
        dict: {success, listing_id, listing_url, error}
    """
    from django.utils import timezone

    listing = MarketplaceListing.objects.get(pk=listing_id)
    auto = listing.automobile

    # Get active content
    content = auto.active_content or auto.contents.last()
    marketplace_copy = content.marketplace_copy if content else auto.description

    # Update status
    listing.mark_processing()

    # Get account
    account_state = storage_state or get_account(0)
    proxy = getattr(settings, 'FB_PROXY', None)
    browser_channel = os.getenv("AUTOMATION_BROWSER_CHANNEL", "chrome").strip() or "chrome"
    browser_executable_path = os.getenv("BROWSER_EXECUTABLE_PATH", "").strip() or None
    persistent_context = os.getenv("AUTOMATION_PERSISTENT_CONTEXT", "True").strip().lower() in {"1", "true", "yes", "on"}
    user_data_dir = Path(os.getenv("AUTOMATION_USER_DATA_DIR", "logs/automation/user_data").strip() or "logs/automation/user_data")
    if profile_path:
        user_data_dir = Path(profile_path)
    if not user_data_dir.is_absolute():
        user_data_dir = Path(getattr(settings, "BASE_DIR", Path(__file__).resolve().parents[3])) / user_data_dir

    result = {"success": False, "listing_id": "", "listing_url": "", "error": ""}

    with sync_playwright() as p:
        launch_args = [
            "--disable-blink-features=AutomationControlled",
            "--disable-dev-shm-usage",
            "--no-sandbox",
            "--disable-notifications",
            "--disable-popup-blocking",
        ]

        if persistent_context:
            context = p.chromium.launch_persistent_context(
                user_data_dir=str(user_data_dir),
                headless=headless,
                slow_mo=random.randint(120, 280),
                executable_path=browser_executable_path,
                channel=browser_channel,
                args=launch_args,
                viewport={
                    'width': 1366 + random.randint(-50, 50),
                    'height': 768 + random.randint(-30, 30)
                },
                user_agent=random.choice([
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                ]),
                ignore_https_errors=True,
                accept_downloads=True,
            )
            browser = None
        else:
            browser = p.chromium.launch(
                headless=headless,
                slow_mo=random.randint(120, 280),
                executable_path=browser_executable_path,
                channel=browser_channel,
                args=launch_args,
            )

            context_options = {
                'storage_state': f"scraper/{account_state}" if isinstance(account_state, str) else account_state,
                'viewport': {
                    'width': 1366 + random.randint(-50, 50),
                    'height': 768 + random.randint(-30, 30)
                },
                'user_agent': random.choice([
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                ])
            }

            if proxy:
                context_options['proxy'] = {'server': proxy}

            context = browser.new_context(**context_options)
        stealth(context)
        context.set_default_timeout(15000)
        context.set_default_navigation_timeout(60000)

        page = context.new_page()

        try:
            print(f"\n🚗 Creating Marketplace listing for: {auto.title}")

            # Navigate to create page
            page.goto(MARKETPLACE_CREATE_URL, timeout=60000, wait_until='domcontentloaded')
            with suppress(Exception):
                page.wait_for_load_state("networkidle", timeout=15000)
            human_delay(2, 4)
            page.mouse.wheel(0, random.randint(200, 400))
            human_delay(2, 3)

            # Check login
            if page.locator("input[name='email']").count() > 0:
                raise Exception("Session expired - login required")

            # Upload photos
            image_files = prepare_images(listing.image_urls or auto.image_urls)
            if image_files:
                print("📸 Uploading photos...")
                upload_input = find_element(page, SELECTORS["photo_upload"])
                if upload_input:
                    upload_input.scroll_into_view_if_needed(timeout=5000)
                    if not _locator_accepts_multiple(upload_input) and len(image_files) > 1:
                        image_files = image_files[:1]
                    upload_input.set_input_files(image_files)
                    human_delay(3, 5)
                    with suppress(Exception):
                        page.wait_for_selector('img, [aria-label*="preview" i], [data-testid*="preview" i]', timeout=15000)
                    print("✅ Photos uploaded")
                else:
                    print("⚠️ Photo upload input not found")

            # Fill Title
            print("📝 Filling title...")
            title_input = find_element(page, SELECTORS["title"])
            if title_input:
                title = listing.title or auto.title
                safe_fill(title_input, title)
                human_delay(1, 2)
                print(f"✅ Title: {title}")

            # Fill Price
            print("💰 Filling price...")
            price_input = find_element(page, SELECTORS["price"])
            if price_input and listing.price:
                price_str = clean_number(listing.price)
                safe_fill(price_input, price_str)
                human_delay(1, 2)
                print(f"✅ Price: {price_str}")

            # Fill Description
            print("📄 Filling description...")
            desc_box = find_element(page, SELECTORS["description"])
            if desc_box:
                desc = marketplace_copy or listing.description or auto.description
                safe_contenteditable_fill(page, desc_box, desc)
                unlock_lexical_editor(page, SELECTORS["description"][0])
                human_delay(2, 3)
                print("✅ Description filled")

            # Fill Year
            if listing.year:
                handle_dropdown(page, "year", listing.year)

            # Fill Make
            if listing.make:
                handle_dropdown(page, "make", listing.make)
                human_delay(1.5, 2.5)  # Wait for Model dropdown to populate

            # Fill Model
            if listing.model:
                handle_dropdown(page, "model", listing.model)

            # Fill Mileage
            print("📊 Filling mileage...")
            mileage_input = find_element(page, SELECTORS["mileage"])
            if mileage_input and listing.mileage:
                safe_fill(mileage_input, str(listing.mileage))
                human_delay(1, 2)
                print(f"✅ Mileage: {listing.mileage}")

            # Fill Fuel Type
            if listing.fuel_type:
                handle_dropdown(page, "fuel", listing.fuel_type)

            # Fill Transmission
            if listing.transmission:
                handle_dropdown(page, "transmission", listing.transmission)

            # Fill Color
            print("🎨 Filling color...")
            color_input = find_element(page, SELECTORS["color"])
            if color_input and listing.color:
                safe_fill(color_input, listing.color)
                human_delay(1, 2)
                print(f"✅ Color: {listing.color}")

            # Fill Location
            print("📍 Filling location...")
            location_input = find_element(page, SELECTORS["location"])
            if location_input and listing.location:
                safe_fill(location_input, listing.location)
                human_delay(2, 3)

                # Select autocomplete suggestion
                try:
                    suggestion = page.locator('[role="listbox"] [role="option"]').first
                    if suggestion and suggestion.is_visible(timeout=3000):
                        suggestion.click()
                        human_delay(1, 2)
                        print(f"✅ Location: {listing.location}")
                except:
                    print("⚠️ No location autocomplete found")

            # Scroll to bottom to reveal buttons
            page.mouse.wheel(0, 500)
            human_delay(1, 2)

            # Click Next (if multi-step)
            next_btn = find_element(page, SELECTORS["next_button"], timeout=3000)
            if next_btn:
                print("➡️ Clicking Next...")
                human_mouse_move(page, SELECTORS["next_button"][0])
                next_btn.click(timeout=5000)
                human_delay(3, 5)

            # Click Publish
            print("🚀 Clicking Publish...")
            publish_btn = find_element(page, SELECTORS["publish_button"], timeout=5000)

            if publish_btn:
                human_mouse_move(page, SELECTORS["publish_button"][0])
                publish_btn.scroll_into_view_if_needed(timeout=5000)
                publish_btn.click(timeout=5000)
                human_delay(6, 10)

                # Verify success by checking URL
                current_url = publish_verification(page, timeout=10000) or page.url
                if "/marketplace/item/" in current_url:
                    # Extract listing ID from URL
                    match = re.search(r'/marketplace/item/(\d+)', current_url)
                    fb_listing_id = match.group(1) if match else ""

                    listing.mark_published(fb_listing_id, current_url)
                    result.update({
                        "success": True,
                        "listing_id": fb_listing_id,
                        "listing_url": current_url,
                    })
                    print(f"✅ Listing published! ID: {fb_listing_id}")
                else:
                    # Check for success toast or modal
                    page_content = page.content()
                    if "listing" in page_content.lower() and ("published" in page_content.lower() or "posted" in page_content.lower()):
                        listing.mark_published("", current_url)
                        result.update({
                            "success": True,
                            "listing_url": current_url,
                        })
                        print("✅ Listing published (detected via page content)")
                    else:
                        raise Exception("Publish verification failed - URL did not change to item page")
            else:
                raise Exception("Publish button not found")

        except Exception as e:
            error_msg = str(e)
            print(f"❌ Listing failed: {error_msg}")

            # Take screenshot
            try:
                screenshot_path = f"marketplace_error_{listing.id}_{int(time.time())}.png"
                page.screenshot(path=screenshot_path)
                listing.screenshot_url = screenshot_path
            except:
                pass

            listing.mark_failed(error_msg)
            result["error"] = error_msg

        finally:
            with suppress(Exception):
                context.close()
            if browser is not None:
                browser.close()

    return result


def post_marketplace_task(listing_id, headless=False):
    """
    Celery-friendly wrapper for create_marketplace_listing.
    """
    try:
        return create_marketplace_listing(listing_id, headless=headless)
    except Exception as e:
        from ..models_marketplace import MarketplaceListing
        listing = MarketplaceListing.objects.get(pk=listing_id)
        listing.mark_failed(str(e))
        return {"success": False, "error": str(e)}

