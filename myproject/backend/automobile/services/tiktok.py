# automobile/services/tiktok.py

import time
from playwright.sync_api import sync_playwright


def login_and_save_session():

    from playwright.sync_api import sync_playwright
    import time

    with sync_playwright() as p:

        context = p.chromium.launch_persistent_context(
            user_data_dir=r"C:\tiktok-playwright-profile",
            headless=False
        )

        page = context.new_page()

        page.goto("https://www.tiktok.com")

        print("\n👉 LOGIN manually (Google / Email)")
        print("👉 This profile is NEW (first time login required)")
        print("👉 Wait 120 seconds...\n")

        time.sleep(120)

        # ✅ check login
        if (
            page.locator('img[alt="Profile photo"]').count() == 0
            and page.locator('[data-e2e="profile-icon"]').count() == 0
        ):
            print("❌ Login failed")
            context.close()
            return

        # ✅ save state
        context.storage_state(path="tiktok_state.json")

        print("✅ Session saved successfully")

        context.close()




# ================================
# ✅ STEP 2: UPLOAD VIDEO
# ================================
def upload_to_tiktok(auto):

    video_path = auto.slideshow_video_url

    if not video_path:
        print("❌ No video found")
        return {"error": "no_video"}

    with sync_playwright() as p:

        browser = p.chromium.launch(headless=False)

        context = browser.new_context(
            storage_state="tiktok_state.json",
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
        )

        page = context.new_page()

        page.goto("https://www.tiktok.com/upload")

        print("⏳ Waiting for upload page...")
        time.sleep(12)

        # 🔥 LOGIN CHECK
        if "login" in page.url or page.locator("text=Log in").count() > 0:
            print("❌ Session expired → re-login required")
            browser.close()
            return {"error": "login_required"}

        print("✅ Logged in")

        # 🎯 WAIT FOR FILE INPUT
        try:
            file_input = page.wait_for_selector('input[type="file"]', timeout=60000)
        except:
            print("❌ Upload UI not found")
            browser.close()
            return {"error": "upload_ui_not_found"}

        # 🎬 UPLOAD
        file_input.set_input_files(video_path)

        print("📤 Uploading...")
        time.sleep(20)

        # 📝 CAPTION
        caption = auto.reel_caption or auto.title or ""

        try:
            caption_box = page.locator('[contenteditable="true"]').first
            caption_box.click()
            caption_box.fill(caption)
        except:
            print("⚠️ Caption not set")

        time.sleep(3)

        # 🚀 POST BUTTON (robust)
        try:
            page.locator('button:has-text("Post")').first.click()
            print("✅ Posted successfully")
        except:
            print("❌ Post button not found")

        time.sleep(10)
        browser.close()

    return {"status": "uploaded"}





'''
# automobile/services/tiktok.py

import time
from playwright.sync_api import sync_playwright


# ================================
# ✅ STEP 1: LOGIN + SAVE SESSION
# ================================
def login_and_save_session():
    """
    Run this ONCE to save TikTok login session
    """

    with sync_playwright() as p:

        # browser = p.chromium.launch(headless=False)
        browser = p.chromium.launch_persistent_context(
            user_data_dir="C:/Users/YourPC/AppData/Local/Google/Chrome/User Data",
            headless=False
        )
        

        # context = browser.new_context()


        page = context.new_page()

        # 🔥 IMPORTANT: open homepage (NOT upload page)
        page.goto("https://www.tiktok.com")

        print("\n👉 LOGIN MANUALLY (Google / Facebook / Email)")
        print("👉 WAIT until homepage loads your profile")
        print("👉 DO NOT close browser")
        print("👉 You have ~90 seconds...\n")

        time.sleep(90)

        # ✅ verify login
        if page.locator('img[alt="Profile photo"]').count() == 0:
            print("❌ Login NOT detected. Try again.")
            browser.close()
            return

        # ✅ save session
        context.storage_state(path="tiktok_state.json")

        print("✅ TikTok session saved successfully")

        browser.close()



'''







'''
# 👉 automobile/services/tiktok.py

import time
from playwright.sync_api import sync_playwright


def upload_tiktok(auto):
    video_path = auto.slideshow_video_url

    if not video_path:
        return {"error": "no_video"}

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)
        page = browser.new_page()

        page.goto("https://www.tiktok.com/upload")

        print("👉 LOGIN TO TIKTOK (FIRST TIME ONLY)")
        input("Press ENTER after login...")

        file_input = page.locator("input[type='file']")
        file_input.set_input_files(video_path)

        time.sleep(10)

        caption = auto.reel_caption or auto.title
        page.fill("div[contenteditable='true']", caption)

        time.sleep(3)

        page.click("button:has-text('Post')")

        time.sleep(10)

        browser.close()

    return {"status": "uploaded"}
'''

