# 🔥 1. automobile/services/fb_group_bot.py (FULL FIXED)
from playwright.sync_api import sync_playwright
from .delay import human_delay, post_delay, long_break
from .media_helper import download_and_compress_image
import time
import random
import re


GROUP_URLS = [
    "https://www.facebook.com/groups/1956028118371695",
]


def generate_caption(auto):
    return auto.fb_post or auto.title


def prepare_images(auto):
    files = []
    for url in auto.images[:3]:
        try:
            files.append(download_and_compress_image(url))
        except:
            pass
    return files


def post_to_group(page, auto, group_url):
    print(f"\n🚀 Posting → {group_url}")

    caption = generate_caption(auto)
    files = prepare_images(auto)

    try:
        # =========================
        # 🔥 LOAD PAGE
        # =========================
        page.goto(group_url, timeout=60000)
        page.wait_for_load_state("domcontentloaded")

        # ✅ LOGIN CHECK (CRITICAL FIX)
        if "login" in page.url or page.locator("input[name='email']").count() > 0:
            print("❌ Facebook session expired. Please login again.")
            return False

        time.sleep(5)

        # =========================
        # 🔥 OPEN COMPOSER
        # =========================
        try:
            page.get_by_role("textbox", name=re.compile("Write something", re.I)).click()
        except:
            page.locator("div[role='textbox']").first.click()

        time.sleep(5)
        print("✅ Composer opened")

        # =========================
        # 🔥 WAIT FOR MODAL
        # =========================
        dialog = page.locator("div[role='dialog']").last
        dialog.wait_for(timeout=20000)

        print("✅ Modal opened")

        # =========================
        # 📸 UPLOAD IMAGE
        # =========================
        file_input = dialog.locator("input[type='file']").first

        if file_input.count() > 0 and files:
            file_input.set_input_files(files)
            print("📸 Images uploaded")
            time.sleep(5)

        # =========================
        # ✍️ TYPE CAPTION
        # =========================
        try:
            textbox = dialog.locator("div[role='textbox']").first
            textbox.click()
            textbox.fill("")
            textbox.type(caption, delay=20)
        except:
            page.keyboard.type(caption, delay=50)

        human_delay(2, 4)

        # =========================
        # 🚀 CLICK POST
        # =========================
        dialog.get_by_role("button", name=re.compile("Post|Share", re.I)).click()

        time.sleep(6)

        print("✅ POSTED SUCCESSFULLY")
        return True

        print("🌐 Current URL:", page.url)
        page.screenshot(path="step_1_loaded.png")

    except Exception as e:
        page.screenshot(path="error.png")  # 🔥 DEBUG
        print("❌ ERROR:", e)
        return False


def post_to_multiple_groups(auto, storage_state="fb_state.json"):
    success = 0

    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=False,
            slow_mo=300  # 🔥 IMPORTANT (see what's happening)
        )

        context = browser.new_context(storage_state=storage_state)
        page = context.new_page()

        for i, group in enumerate(GROUP_URLS):

            if i > 0 and i % 5 == 0:
                long_break()

            ok = post_to_group(page, auto, group)

            if ok:
                success += 1

            post_delay()

        browser.close()

    return {"success": success, "total": len(GROUP_URLS)}








'''
# 📁 automobile/services/fb_group_bot.py
from playwright.sync_api import sync_playwright
from .delay import human_delay, post_delay, long_break
from .media_helper import download_and_compress_image
import time
import random
import re


GROUP_URLS = [
    "https://www.facebook.com/groups/1956028118371695",
]


# =========================
# 🧠 CAPTION VARIATION
# =========================
def generate_caption_variation(auto):
    base = auto.fb_post or auto.title

    variations = [
        f"{base}\n\n🔥 Available now!",
        f"{base}\n\n📞 Inbox for details",
        f"{base}\n\n💥 Limited offer!",
        f"{base}\n\n🚗 Ready to drive",
    ]

    return random.choice(variations)


# =========================
# 📸 PREPARE IMAGES
# =========================
def prepare_images(auto):
    files = []

    for url in auto.images[:3]:
        try:
            img = download_and_compress_image(url)
            files.append(img)
        except:
            pass

    return files


# =========================
# 🚀 CORE POST FUNCTION
# =========================
def post_to_group(page, auto, group_url):

    print(f"\n🚀 Posting → {group_url}")

    caption = generate_caption_variation(auto)
    files = prepare_images(auto)

    # =========================
    # 🔥 LOAD PAGE
    # =========================
    page.goto(group_url)
    page.wait_for_load_state("networkidle")
    time.sleep(5)

    # Human behavior
    page.mouse.move(random.randint(200, 800), random.randint(200, 600))

    # =========================
    # 🔥 STEP 1: OPEN COMPOSER
    # =========================
    try:
        page.get_by_role("textbox", name=re.compile("Write something", re.I)).click()
    except:
        try:
            page.locator("div[role='textbox']").first.click()
        except:
            print("❌ Cannot open composer")
            return False

    time.sleep(5)
    print("✅ Composer opened")

    # =========================
    # 🔥 STEP 2: WAIT FOR MODAL
    # =========================
    dialog = page.locator("div[role='dialog']").last

    try:
        dialog.wait_for(timeout=15000)
    except:
        print("❌ Modal not detected")
        return False

    print("✅ Modal opened")

    # =========================
    # 🔥 STEP 3: UPLOAD IMAGE (BYPASS UI)
    # =========================
    try:
        file_input = dialog.locator("input[type='file']").first

        if file_input.count() > 0 and files:
            file_input.set_input_files(files)
            print("📸 Images uploaded")
            time.sleep(5)
        else:
            print("⚠️ No file input or no files")
    except Exception as e:
        print("⚠️ Upload error:", e)

    # =========================
    # 🔥 STEP 4: TYPE CAPTION (AI CONTENT)
    # =========================
    try:
        textbox = dialog.locator("div[role='textbox']").first
        textbox.click()
        textbox.fill("")  # clear
        textbox.type(caption, delay=20)
        print("✍️ Caption added")
    except:
        page.keyboard.type(caption, delay=50)
        print("⚠️ Fallback typing used")

    human_delay(2, 4)

    # =========================
    # 🔥 STEP 5: CLICK POST
    # =========================
    try:
        dialog.get_by_role("button", name=re.compile("Post|Share", re.I)).click()
    except:
        try:
            dialog.get_by_text("Post").click()
        except:
            buttons = dialog.locator("div[role='button']")
            buttons.last.click()

    time.sleep(6)

    print("✅ POSTED SUCCESSFULLY")
    return True


# =========================
# 🔁 MULTI GROUP ENGINE
# =========================
def post_to_multiple_groups(auto):
    success = 0

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)

        context = browser.new_context(
            storage_state="fb_state.json"
        )

        page = context.new_page()

        for i, group in enumerate(GROUP_URLS):

            if i > 0 and i % 5 == 0:
                long_break()

            try:
                ok = post_to_group(page, auto, group)
                if ok:
                    success += 1
            except Exception as e:
                print("❌ ERROR:", e)

            post_delay()

        browser.close()

    return {
        "success": success,
        "total": len(GROUP_URLS)
    }
'''






'''
from playwright.sync_api import sync_playwright
from .delay import human_delay, post_delay, long_break
from .media_helper import download_and_compress_image
import time
import random
import os


GROUP_URLS = [
    "https://www.facebook.com/groups/1956028118371695",
]


# =========================
# 🧠 CAPTION VARIATION
# =========================
def generate_caption_variation(base):
    variations = [
        f"{base}\n\n🔥 Available now!",
        f"{base}\n\n📞 Inbox for details",
        f"{base}\n\n💥 Limited offer!",
        f"{base}\n\n🚗 Ready to drive",
    ]
    return random.choice(variations)


# =========================
# 📸 PREPARE MULTIPLE IMAGES
# =========================
def prepare_images(auto):
    files = []

    for url in auto.images[:3]:  # max 3 images
        try:
            img = download_and_compress_image(url)
            files.append(img)
        except:
            pass

    return files


# =========================
# 🚀 POST TO GROUP (FINAL)
# =========================
def post_to_group(page, auto, group_url):
    caption = generate_caption_variation(auto.fb_post or auto.title)

    print(f"\n🚀 Posting → {group_url}")

    page.goto(group_url)
    time.sleep(12)

    # =========================
    # 🔥 STEP 1: CLICK PHOTO/VIDEO (CRITICAL FIX)
    # =========================
    try:
        page.get_by_text("Photo/video").first.click()
    except:
        try:
            page.get_by_text("Add photos").click()
        except:
            print("❌ Cannot find media button")
            return False

    time.sleep(5)

    # =========================
    # 🔥 STEP 2: WAIT FOR MODAL
    # =========================
    dialog = page.locator("div[role='dialog']")

    try:
        dialog.wait_for(timeout=15000)
        print("✅ Modal opened")
    except:
        print("❌ Modal not opened")
        return False

    # =========================
    # 📸 STEP 3: UPLOAD MULTIPLE IMAGES
    # =========================
    files = prepare_images(auto)

    if files:
        try:
            print("📸 Uploading images:", files)
            dialog.set_input_files("input[type='file']", files)
            time.sleep(12)
        except Exception as e:
            print("⚠️ Upload failed:", e)

    # =========================
    # ✍️ STEP 4: TYPE CAPTION
    # =========================
    try:
        dialog.locator("div[role='textbox']").first.fill(caption)
    except:
        print("❌ Cannot type caption")

    human_delay(2, 4)

    # =========================
    # 🚀 STEP 5: CLICK POST
    # =========================
    try:
        dialog.get_by_role("button", name="Post").click()
    except:
        try:
            dialog.get_by_text("Post").click()
        except:
            try:
                dialog.get_by_text("Share").click()
            except:
                print("❌ Post button not found")
                return False

    time.sleep(6)

    print("✅ POSTED SUCCESSFULLY")
    return True


# =========================
# 🔁 MULTI-GROUP ENGINE
# =========================
def post_to_multiple_groups(auto):
    success = 0

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)

        context = browser.new_context(storage_state="fb_state.json")
        page = context.new_page()

        for i, group in enumerate(GROUP_URLS):

            if i > 0 and i % 5 == 0:
                long_break()

            ok = post_to_group(page, auto, group)

            if ok:
                success += 1

            post_delay()

        browser.close()

    return {
        "success": success,
        "total": len(GROUP_URLS)
    }
'''







'''
# 📁 automobile/services/fb_group_bot.py

from playwright.sync_api import sync_playwright
from .delay import human_delay, post_delay, long_break
from .media_helper import (
    download_and_compress_image,
    prepare_video,
    is_valid_file
)

import time
import os


GROUP_URLS = [
    "https://www.facebook.com/groups/1956028118371695",
]


def post_to_group(page, auto, group_url):
    caption = auto.fb_post or auto.title

    print(f"\n🚀 Posting → {group_url}")

    page.goto(group_url)
    time.sleep(12)

    # =====================
    # 📝 CLICK POST BOX
    # =====================
    try:
        page.locator("div[role='textbox']").first.click()
    except:
        print("❌ textbox not found")
        return False

    time.sleep(3)

    # =====================
    # ✍️ WRITE CAPTION
    # =====================
    page.locator("div[role='textbox']").first.fill(caption)

    human_delay(2, 4)

    # =====================
    # 📸 IMAGE (BEST METHOD)
    # =====================
    file_path = None

    if auto.images:
        try:
            file_path = download_and_compress_image(auto.images[0])
        except Exception as e:
            print("⚠️ image error:", e)

    # =====================
    # 🎥 VIDEO (OPTIONAL)
    # =====================
    video_path = prepare_video(auto)

    upload_path = None

    if file_path and is_valid_file(file_path):
        upload_path = file_path
        print("📸 using image")

    elif video_path and is_valid_file(video_path):
        upload_path = video_path
        print("🎥 using video")

    # =====================
    # ⬆️ UPLOAD MEDIA
    # =====================
    if upload_path:
        try:
            print("⬆️ uploading:", upload_path)
            page.set_input_files("input[type='file']", upload_path)
            time.sleep(12)
        except Exception as e:
            print("⚠️ upload failed:", e)

    # =====================
    # 🔥 HANDLE MODAL
    # =====================
    try:
        dialog = page.locator("div[role='dialog']")
        dialog.wait_for(timeout=15000)

        print("📦 modal detected")

        time.sleep(5)

        # Try multiple button options
        if dialog.get_by_role("button", name="Post").count() > 0:
            dialog.get_by_role("button", name="Post").click()

        elif dialog.get_by_text("Post").count() > 0:
            dialog.get_by_text("Post").click()

        elif dialog.get_by_text("Share").count() > 0:
            dialog.get_by_text("Share").click()

        else:
            print("❌ post button not found")
            return False

    except:
        print("❌ modal not found")
        return False

    time.sleep(6)

    print("✅ POSTED SUCCESSFULLY")
    return True


def post_to_multiple_groups(auto):
    success = 0

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)

        context = browser.new_context(storage_state="fb_state.json")
        page = context.new_page()

        for i, group in enumerate(GROUP_URLS):

            if i > 0 and i % 5 == 0:
                long_break()

            ok = post_to_group(page, auto, group)

            if ok:
                success += 1

            post_delay()

        browser.close()

    return {
        "success": success,
        "total": len(GROUP_URLS)
    }
'''







'''
# 📁 automobile/services/fb_group_bot.py

from playwright.sync_api import sync_playwright
from .delay import human_delay, post_delay, long_break
import time
import os


# 🔥 ADD YOUR TARGET GROUPS HERE
GROUP_URLS = [
    "https://www.facebook.com/groups/1956028118371695",
    # add more groups here
]


def post_to_group(page, auto, group_url):
    caption = auto.fb_post or auto.title
    video_path = auto.slideshow_video_url  # local path

    print(f"\n🚀 Posting → {group_url}")

    page.goto(group_url)
    time.sleep(12)

    # 🔐 login check
    if page.locator("text=Log in").count() > 0:
        print("❌ Session expired")
        return False

    # ✅ click "Write something..."
    try:
        page.locator("div[role='textbox']").first.click()
    except:
        print("❌ textbox not found")
        return False

    time.sleep(3)

    # ✅ TYPE CONTENT
    page.locator("div[role='textbox']").first.fill(caption)

    human_delay(2, 4)

    # 🔥 HANDLE MEDIA (IMPORTANT)
    if video_path and os.path.exists(video_path):
        try:
            print("📹 uploading media...")
            page.set_input_files("input[type='file']", video_path)
            time.sleep(15)
        except Exception as e:
            print("⚠️ media upload failed:", e)

    # 🔥 HANDLE MODAL (VERY IMPORTANT)
    try:
        dialog = page.locator("div[role='dialog']")
        dialog.wait_for(timeout=10000)

        print("📦 modal detected")

        # Try multiple buttons
        try:
            dialog.get_by_role("button", name="Post").click()
        except:
            try:
                dialog.get_by_text("Post").click()
            except:
                dialog.get_by_text("Share").click()

    except:
        # fallback (no modal)
        try:
            page.get_by_role("button", name="Post").click()
        except:
            try:
                page.get_by_text("Post").click()
            except:
                print("❌ post button not found")
                return False

    time.sleep(6)

    print("✅ posted")
    return True


def post_to_multiple_groups(auto):
    success = 0

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)

        context = browser.new_context(storage_state="fb_state.json")
        page = context.new_page()

        for i, group in enumerate(GROUP_URLS):

            if i > 0 and i % 5 == 0:
                long_break()  # anti-ban

            ok = post_to_group(page, auto, group)

            if ok:
                success += 1

            post_delay()

        browser.close()

    return {
        "success": success,
        "total": len(GROUP_URLS)
    }
'''







'''
# 📁 automobile/services/fb_group_bot.py
from playwright.sync_api import sync_playwright
from .delay import human_delay, long_break
import time
import random




GROUP_URLS = [
    "https://www.facebook.com/groups/1956028118371695",
    # add more groups here
]




def test_post_with_auto(auto):
    from playwright.sync_api import sync_playwright
    import time

    group_url = "https://www.facebook.com/groups/1956028118371695"
    caption = auto.fb_post or auto.title

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)
        context = browser.new_context(storage_state="fb_state.json")
        page = context.new_page()

        page.goto(group_url)
        time.sleep(12)

        page.click("div[role='textbox']")
        time.sleep(2)

        page.keyboard.type(caption)
        time.sleep(2)

        page.click("div[aria-label='Post']")
        time.sleep(5)

        browser.close()

    return {"status": "ok"}





def post_to_single_group(page, group_url, caption, video_path=None):
    print(f"🚀 Posting to: {group_url}")

    page.goto(group_url)
    human_delay(5, 8)

    # Scroll (human behavior)
    page.mouse.wheel(0, random.randint(500, 1500))
    human_delay()

    # Click post box
    try:
        page.click("div[role='textbox']", timeout=10000)
    except:
        print("❌ Post box not found")
        return False

    human_delay()

    # Type like human
    for char in caption:
        page.keyboard.type(char)
        time.sleep(random.uniform(0.01, 0.05))

    human_delay()

    # Upload media
    if video_path:
        try:
            page.set_input_files("input[type='file']", video_path)
            human_delay(8, 15)
        except:
            print("⚠️ Upload failed")

    # Click post
    try:
        page.click("div[aria-label='Post']")
    except:
        print("❌ Post button not found")
        return False

    human_delay(5, 10)

    print("✅ Posted successfully")
    return True




def post_to_multiple_groups(auto):
    caption = auto.fb_post or auto.title
    video_path = auto.slideshow_video_url

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)

        context = browser.new_context(storage_state="fb_state.json")
        page = context.new_page()

        success = 0

        for i, group in enumerate(GROUP_URLS):

            if i % 5 == 0 and i != 0:
                long_break()  # anti-ban pause

            ok = post_to_single_group(page, group, caption, video_path)

            if ok:
                success += 1

            human_delay(10, 25)  # delay between groups

        browser.close()

    return {"posted": success, "total": len(GROUP_URLS)}
'''









'''
# 📁 automobile/services/fb_group_bot.py
from playwright.sync_api import sync_playwright
from .delay import human_delay, long_break
import time
import random


GROUP_URLS = [
    "https://www.facebook.com/groups/1956028118371695",
    # add more groups here
]


def post_to_single_group(page, group_url, caption, video_path=None):
    print(f"🚀 Posting to: {group_url}")

    page.goto(group_url)
    human_delay(5, 8)

    # Scroll (human behavior)
    page.mouse.wheel(0, random.randint(500, 1500))
    human_delay()

    # Click post box
    try:
        page.click("div[role='textbox']", timeout=10000)
    except:
        print("❌ Post box not found")
        return False

    human_delay()

    # Type like human
    for char in caption:
        page.keyboard.type(char)
        time.sleep(random.uniform(0.01, 0.05))

    human_delay()

    # Upload media
    if video_path:
        try:
            page.set_input_files("input[type='file']", video_path)
            human_delay(8, 15)
        except:
            print("⚠️ Upload failed")

    # Click post
    try:
        page.click("div[aria-label='Post']")
    except:
        print("❌ Post button not found")
        return False

    human_delay(5, 10)

    print("✅ Posted successfully")
    return True


def post_to_multiple_groups(auto):
    caption = auto.fb_post or auto.title
    video_path = auto.slideshow_video_url

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)

        context = browser.new_context(storage_state="fb_state.json")
        page = context.new_page()

        success = 0

        for i, group in enumerate(GROUP_URLS):

            if i % 5 == 0 and i != 0:
                long_break()  # anti-ban pause

            ok = post_to_single_group(page, group, caption, video_path)

            if ok:
                success += 1

            human_delay(10, 25)  # delay between groups

        browser.close()

    return {"posted": success, "total": len(GROUP_URLS)}
'''
