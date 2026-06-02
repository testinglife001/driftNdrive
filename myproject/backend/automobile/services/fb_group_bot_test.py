# 📁 automobile/services/fb_group_bot_test.py
from playwright.sync_api import sync_playwright
import time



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

        page.set_input_files("input[type='file']", auto.slideshow_video_url)
        time.sleep(10)

        page.keyboard.type(caption)
        time.sleep(2)

        page.click("div[aria-label='Post']")
        time.sleep(5)

        browser.close()

    return {"status": "ok"}



'''
def test_post_single_group():
    group_url = "https://www.facebook.com/groups/1956028118371695"
    caption = "🔥 TEST POST FROM AUTOMATION 🚗"

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)

        context = browser.new_context(storage_state="fb_state.json")
        page = context.new_page()

        page.goto(group_url)

        print("👉 Waiting for page load...")
        time.sleep(15)

        # 🔥 DEBUG: check login
        if page.locator("text=Log in").count() > 0:
            print("❌ Not logged in")
            return

        print("✅ Logged in")

        # Click post box
        # page.click("div[role='textbox']")
        page.locator("div[role='textbox']").first.click()
        time.sleep(3)

        # Type caption
        page.keyboard.type(caption)
        time.sleep(3)

        # Click Post
        # page.click("div[aria-label='Post']")
        page.get_by_text("Post").click()
        time.sleep(5)

        print("✅ TEST POST DONE")

        browser.close()
'''

