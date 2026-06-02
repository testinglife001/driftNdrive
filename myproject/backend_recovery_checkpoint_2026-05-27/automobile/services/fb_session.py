# 📁 automobile/services/fb_session.py
from playwright.sync_api import sync_playwright
import time


def login_and_save_fb_session():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)

        context = browser.new_context()
        page = context.new_page()

        page.goto("https://www.facebook.com")

        print("👉 LOGIN MANUALLY (VERY IMPORTANT)")
        print("👉 WAIT until homepage fully loads")

        time.sleep(120)  # give enough time

        # Save session
        context.storage_state(path="fb_state.json")

        print("✅ Facebook session saved")

        browser.close()