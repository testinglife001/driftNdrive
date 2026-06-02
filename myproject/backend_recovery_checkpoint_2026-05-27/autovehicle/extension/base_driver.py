# autovehicle/extension/base_driver.py
import undetected_chromedriver as uc
import os


class BrowserDriver:

    def __init__(self, browser='chrome'):
        self.browser = browser

    def get_driver(self):
        return self.chrome_driver()

    def chrome_driver(self):

        options = uc.ChromeOptions()

        profile_path = os.path.abspath("chrome_profile")

        options.add_argument(f"--user-data-dir={profile_path}")

        options.add_argument("--start-maximized")
        options.add_argument("--disable-blink-features=AutomationControlled")
        options.add_argument("--disable-infobars")
        options.add_argument("--disable-dev-shm-usage")
        options.add_argument("--no-sandbox")
        options.add_argument("--disable-gpu")

        driver = uc.Chrome(
            options=options,
            version_main=148,
            use_subprocess=True
        )

        return driver

    
