import os
import asyncio
import uuid
import requests
from playwright.async_api import async_playwright
from django.conf import settings
from automobile.models import Automobile, AutomationLog, AutomationType, AutomationStatus

class PlaywrightAutomation:
    def __init__(self, automobile_id, user_data_dir="chrome_profile"):
        self.automobile_id = automobile_id
        self.user_data_dir = os.path.abspath(user_data_dir)
        self.fb_state_path = os.path.abspath(os.path.join(settings.BASE_DIR, "..", "scraper", "fb_state.json"))
        # Ensure media directory exists for temp images
        self.temp_image_dir = os.path.join(settings.BASE_DIR, "media", "temp_images")
        os.makedirs(self.temp_image_dir, exist_ok=True)

    async def new_browser_context(self, playwright):
        browser = await playwright.chromium.launch(
            channel="chrome",
            headless=False,
            args=["--disable-blink-features=AutomationControlled"],
        )
        context_kwargs = {
            "no_viewport": True,
            "ignore_https_errors": True,
            "accept_downloads": True,
        }
        if os.path.exists(self.fb_state_path):
            context_kwargs["storage_state"] = self.fb_state_path
        context = await browser.new_context(**context_kwargs)
        return browser, context

    async def get_automobile_data(self):
        """Fetch Automobile data from the database by ID."""
        try:
            return await asyncio.to_thread(Automobile.objects.get, pk=self.automobile_id)
        except Automobile.DoesNotExist:
            print(f"Error: Automobile with ID {self.automobile_id} does not exist.")
            return None

    def download_images(self, image_urls):
        """Download images to local temp storage for uploading."""
        paths = []
        for url in image_urls[:10]: # Marketplace limit
            try:
                ext = url.split('.')[-1].split('?')[0] or 'jpg'
                if len(ext) > 4: ext = 'jpg'
                filename = f"{uuid.uuid4()}.{ext}"
                filepath = os.path.join(self.temp_image_dir, filename)
                response = requests.get(url, timeout=15)
                if response.status_code == 200:
                    with open(filepath, 'wb') as f:
                        f.write(response.content)
                    paths.append(filepath)
            except Exception as e:
                print(f"Image download failed for {url}: {e}")
        return paths

    async def log_automation(self, automobile, auto_type, status, message="", target=""):
        """Save automation results to the database."""
        await asyncio.to_thread(
            AutomationLog.objects.create,
            automobile=automobile,
            automation_type=auto_type,
            status=status,
            message=message,
            target=target
        )

    async def fill_marketplace_listing(self, url="https://www.facebook.com/marketplace/create/vehicle"):
        """Automate Facebook Marketplace Vehicle Listing."""
        automobile = await self.get_automobile_data()
        if not automobile: return

        async with async_playwright() as p:
            # Launch persistent context to reuse login session
            context = await p.chromium.launch_persistent_context(
                user_data_dir=self.user_data_dir,
                headless=False,
                no_viewport=True,
                args=["--disable-blink-features=AutomationControlled"]
            )
            page = await context.new_page()
            
            try:
                print(f"Navigating to Marketplace: {url}")
                await page.goto(url, wait_until="networkidle")
                
                # Check if we need to log in (if cookies expired)
                if await page.get_by_label("Email or phone").is_visible():
                    print("Session expired or profile not found. Please log in manually once.")
                    await self.log_automation(automobile, AutomationType.MARKETPLACE_LISTING, AutomationStatus.FAILED, "Manual login required", target=url)
                    return

                # --- Fill Form ---
                print("Filling Marketplace form...")
                
                # Vehicle Type
                try:
                    await page.get_by_label("Vehicle type").click()
                    await page.get_by_role("option", name="Car/Truck").click()
                except: pass

                # Photos (Upload first as it takes time)
                image_paths = await asyncio.to_thread(self.download_images, automobile.get_all_image_urls())
                if image_paths:
                    async with page.expect_file_chooser() as fc_info:
                        # FB uses various labels for photo upload
                        await page.get_by_text("Add photos").click()
                    file_chooser = await fc_info.value
                    await file_chooser.set_files(image_paths)

                # Year, Make, Model
                await page.get_by_label("Year").fill(str(automobile.year or ""))
                await page.get_by_label("Make").fill(automobile.make or "")
                await page.get_by_label("Model").fill(automobile.model or "")
                
                # Price
                if automobile.price:
                    await page.get_by_label("Price").fill(str(int(automobile.price)))

                # Mileage
                if automobile.mileage:
                    try:
                        await page.get_by_label("Mileage").fill(str(automobile.mileage))
                    except: pass

                # Body Type
                try:
                    await page.get_by_label("Body type").click()
                    # Try to match based on DB value
                    await page.get_by_role("option", name=automobile.body_type or "Sedan", exact=False).click()
                except: pass

                # Condition
                try:
                    await page.get_by_label("Vehicle condition").click()
                    await page.get_by_role("option", name=automobile.condition or "Used - Good", exact=False).click()
                except: pass

                # Description
                desc = automobile.description or f"{automobile.display_name} available for sale."
                await page.get_by_label("Description").fill(desc)

                # Wait for images to process
                await page.wait_for_timeout(5000)

                # --- Auto Publish ---
                print("Proceeding to Publish...")
                await page.get_by_role("button", name="Next").click()
                await page.wait_for_timeout(2000)
                
                # Sometimes there's a second Next for visibility settings
                if await page.get_by_role("button", name="Next").is_visible():
                    await page.get_by_role("button", name="Next").click()
                    await page.wait_for_timeout(2000)

                # Final Publish
                publish_btn = page.get_by_role("button", name="Publish")
                await publish_btn.wait_for(state="visible")
                await publish_btn.click()
                
                # Wait to confirm publication
                await page.wait_for_timeout(10000)
                await self.log_automation(automobile, AutomationType.MARKETPLACE_LISTING, AutomationStatus.SUCCESS, "Successfully Published to Marketplace", target=url)
                print("Automation Completed: Published.")

            except Exception as e:
                print(f"Marketplace automation failed: {e}")
                await self.log_automation(automobile, AutomationType.MARKETPLACE_LISTING, AutomationStatus.FAILED, str(e), target=url)
            finally:
                await context.close()

    async def post_to_group(self, group_url):
        """Automate Facebook Group Posting."""
        automobile = await self.get_automobile_data()
        if not automobile: return

        async with async_playwright() as p:
            browser, context = await self.new_browser_context(p)
            page = await context.new_page()
            
            try:
                print(f"Navigating to Group: {group_url}")
                await page.goto(group_url, wait_until="networkidle")

                # Open "Write something..." modal
                # Multiple possible selectors for the post box
                post_trigger = page.get_by_text("Write something...", exact=False).or_(page.get_by_text("Create a public post...", exact=False))
                await post_trigger.first.click()
                
                # Wait for the content-editable area
                editable = page.locator('[role="textbox"][contenteditable="true"]').first
                await editable.wait_for(state="visible")
                
                # Construct Post Content
                content = automobile.group_post_text
                if not content:
                    content = f"🚗 {automobile.display_name}\n💰 Price: {automobile.formatted_price}\n📍 Location: {automobile.location}\n\n{automobile.description}"
                
                image_urls = [
                    str(url).strip()
                    for url in automobile.get_all_image_urls()
                    if str(url).strip().startswith(("http://", "https://"))
                ]
                preview_ok = False
                if image_urls:
                    print("Pasting image URLs first to trigger Group composer preview...")
                    baseline = await page.locator("div[role='dialog'] img").count()
                    await editable.fill("\n".join(image_urls))
                    for _ in range(50):
                        if await page.locator("div[role='dialog'] img").count() > baseline:
                            preview_ok = True
                            break
                        await page.wait_for_timeout(500)

                print("Pasting content to Group post after image preview...")
                if image_urls:
                    await editable.type(f"\n\n{content}", delay=10)
                else:
                    await editable.fill(content)

                # Add Photos only if Facebook did not render URL preview.
                image_paths = []
                if image_urls and not preview_ok:
                    image_paths = await asyncio.to_thread(self.download_images, image_urls)
                if image_paths:
                    print("Uploading photos to Group post...")
                    # Click Photo/Video icon
                    await page.get_by_label("Photo/video").first.click()
                    async with page.expect_file_chooser() as fc_info:
                        # The "Add photos/videos" text appears after clicking the icon
                        await page.get_by_text("Add photos/videos", exact=False).click()
                    file_chooser = await fc_info.value
                    await file_chooser.set_files(image_paths)

                # Wait for upload processing
                await page.wait_for_timeout(7000)

                # Auto Publish
                print("Clicking Post...")
                post_btn = page.get_by_role("button", name="Post", exact=True)
                await post_btn.wait_for(state="visible")
                await post_btn.click()
                
                # Confirm post appeared
                await page.wait_for_timeout(8000)
                await self.log_automation(automobile, AutomationType.GROUP_POST, AutomationStatus.SUCCESS, "Successfully Posted to Group", target=group_url)
                print("Automation Completed: Posted to Group.")

            except Exception as e:
                print(f"Group post automation failed: {e}")
                await self.log_automation(automobile, AutomationType.GROUP_POST, AutomationStatus.FAILED, str(e), target=group_url)
            finally:
                await context.close()
                await browser.close()
