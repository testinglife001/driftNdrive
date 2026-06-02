# autovehicle/extension/fb_group_poster.py
import time

from selenium.webdriver.common.by import By

from autovehicle.models import AutoVehicle, FacebookPostLog

from .base_driver import BrowserDriver
from .helpers import HumanActions
from .image_handler import ImageHandler


class FacebookGroupPoster:

    def __init__(self, vehicle_id):
        self.vehicle = AutoVehicle.objects.get(id=vehicle_id)
        self.driver = BrowserDriver().get_driver()

    def generate_caption(self):

        return f'''
🚗 {self.vehicle.year} {self.vehicle.make} {self.vehicle.model}

📍 Location: {self.vehicle.location}
📏 Mileage: {self.vehicle.mileage}
⛽ Fuel Type: {self.vehicle.fuel_type}
⚙ Transmission: {self.vehicle.transmission}
💰 Price: {self.vehicle.price}

📝 Description:
{self.vehicle.description}
'''

    def upload_images(self):
        handler = ImageHandler(self.driver)
        handler.upload_images(self.vehicle.image_urls)

    def post_to_group(self, group_url):

        self.driver.get(group_url)
        time.sleep(5)

        post_box = self.driver.find_element(
            By.XPATH,
            "//*[contains(text(),'Write something') or contains(text(),'Create public post')]"
        )

        post_box.click()
        time.sleep(2)

        editable = self.driver.find_element(By.CSS_SELECTOR, '[contenteditable="true"]')

        HumanActions.type_like_human(editable, self.generate_caption())

        self.upload_images()

        time.sleep(5)

        buttons = self.driver.find_elements(By.XPATH, "//span[contains(text(),'Post')]")

        if buttons:
            buttons[0].click()

        FacebookPostLog.objects.create(
            vehicle=self.vehicle,
            group_url=group_url,
            status='posted',
            message='Successfully posted to Facebook group',
        )

        time.sleep(5)
        self.driver.quit()



