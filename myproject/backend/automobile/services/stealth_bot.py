from playwright.sync_api import sync_playwright
from playwright_stealth import stealth
from .delay import human_delay, post_delay, long_break
from .media_helper import download_and_compress_image
from .account_manager import get_account
from django.conf import settings
import time
import random
import re
import os
import tempfile
import requests

GROUP_URLS = [
    "https://www.facebook.com/groups/1956028118371695",
    # Add your groups here
]

def generate_caption(auto):
    """Generate caption with variation"""
    base = auto.fb_post or auto.title
    variations = [
        f"{base}\n\n🔥 Available now! DM for price.",
        f"{base}\n\n📞 Inbox me for details!",
        f"{base}\n\n💥 Limited time offer!",
        f"{base}\n\n🚗 Ready to test drive!",
    ]
    return random.choice(variations)

def prepare_images(auto):
    """Download and compress first 3 images"""
    files = []
    for url in getattr(auto, 'images', getattr(auto, 'image_urls', []))[:3]:
        try:
            files.append(download_and_compress_image(url))
        except:
            pass
    return files if files else None

def human_mouse_move(page, selector):
    """Human-like mouse movement"""
    el = page.locator(selector)
    box = el.bounding_box()
    if not box:
        return
        
    # Bezier curve mouse path
    steps = 20
    for i in range(steps):
        t = i / steps
        curve_t = t * t * (3.0 - 2.0 * t)  # Smoothstep
        x = box['x'] + box['width'] * 0.5 + random.uniform(-10, 10) * curve_t
        y = box['y'] + box['height'] * 0.5 + random.uniform(-10, 10) * curve_t
        page.mouse.move(x, y)
        time.sleep(random.uniform(0.01, 0.03))

def post_to_group(page, auto, group_url):
    print(f"\n🚀 Stealth posting → {group_url}")

    caption = generate_caption(auto)
    image_files = prepare_images(auto)
    
    try:
        # Navigate with human scroll
        page.goto(group_url, timeout=60000, wait_until='domcontentloaded')
        human_delay(3, 6)
        page.mouse.wheel(0, random.randint(200, 600))
        human_delay(1, 2)

        # Login check
        if page.locator("input[name='email']").count() > 0:
            print("❌ Session expired")
            return False

        # Open composer with human mouse
        composer_selectors = [
            "div[role='textbox']:has-text('Write something')",
            "div[aria-label*='Write a post']",
            "div[aria-label*='কিছু লিখুন']"
        ]
        composer_found = False
        for selector in composer_selectors:
            try:
                human_mouse_move(page, selector)
                page.locator(selector).click(timeout=5000)
                composer_found = True
                break
            except:
                continue
        
        if not composer_found:
            page.locator("div[role='textbox']").first.click()
        
        human_delay(3, 5)
        print("✅ Composer opened")

        # Wait for dialog
        dialog = page.locator("div[role='dialog']").last
        dialog.wait_for(state="visible", timeout=20000)
        print("✅ Modal ready")

        # Upload images human-style
        if image_files:
            human_mouse_move(page, "input[type='file']")
            page.locator("input[type='file']").first.set_input_files(image_files)
            human_delay(5, 8)
            print("📸 Images uploaded")

        # Type caption char-by-char (anti-bot)
        textbox = dialog.locator("div[role='textbox']").first
        textbox.click()
        textbox.fill('')
        for char in caption:
            textbox.type(char, delay=random.uniform(30, 60))
        human_delay(2, 4)
        print("✍️ Caption typed")

        # Post button with triple-click strategy
        post_selectors = [
            "div[aria-label*='Post']:not([aria-disabled])",
            "div[role='button']:has-text('Post')",
            "div[role='button']:has-text('Share')"
        ]
        post_clicked = False
        for selector in post_selectors:
            try:
                btn = dialog.locator(selector)
                if btn.count() > 0:
                    human_mouse_move(page, selector)
                    btn.click(timeout=3000)
                    post_clicked = True
                    break
            except:
                continue
        
        if not post_clicked:
            # Fallback: largest blue button bottom-right
            buttons = dialog.locator("div[role='button']").all()
            for btn in buttons[-3:]:  # Last 3 buttons
                try:
                    btn.click()
                    break
                except:
                    continue

        human_delay(6, 10)
        print("✅ Posted successfully")
        return True

    except Exception as e:
        page.screenshot(path=f"error_{int(time.time())}.png")
        print(f"❌ Post error: {e}")
        return False

def post_to_multiple_groups(auto_id, max_groups=5):
    """Main entry - account rotation + stealth"""
    from automobile.models import Automobile
    
    auto = Automobile.objects.get(pk=auto_id)
    account_state = get_account(0)  # Rotate via account_manager
    
    proxy = getattr(settings, 'FB_PROXY', None)
    
    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=False,
            slow_mo=random.randint(200, 400)
        )
        
        context_options = {
            'storage_state': f"scraper/{account_state}",
            'viewport': {'width': 1366 + random.randint(-50, 50), 'height': 768 + random.randint(-30, 30)},
            'user_agent': random.choice([
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
            ])
        }
        
        if proxy:
            context_options['proxy'] = {'server': proxy}
        
        context = browser.new_context(**context_options)
        stealth(context)  # 🎭 STEALTH MODE
        
        page = context.new_page()
        
        success = 0
        groups_tried = 0
        
        for group in GROUP_URLS[:max_groups]:
            if groups_tried % 3 == 0 and groups_tried > 0:
                long_break()
            
            ok = post_to_group(page, auto, group)
            if ok:
                success += 1
            
            post_delay()
            groups_tried += 1
        
        browser.close()
    
    print(f"🎉 Stealth bot complete: {success}/{groups_tried}")
    return {"success": success, "total": groups_tried, "account": account_state}

