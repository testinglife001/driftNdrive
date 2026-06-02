# autovehicle/extension/image_handler.py
import os
import requests
import uuid

from selenium.webdriver.common.by import By
from selenium.webdriver.common.action_chains import ActionChains

from .config import TEMP_IMAGE_PATH


class ImageHandler:

    def __init__(self, driver):
        self.driver = driver

        if not os.path.exists(TEMP_IMAGE_PATH):
            os.makedirs(TEMP_IMAGE_PATH)

    def download_images(self, image_urls):
        downloaded = []

        for url in image_urls:
            filename = os.path.join(
                TEMP_IMAGE_PATH,
                f'{uuid.uuid4()}.jpg'
            )

            response = requests.get(url)

            with open(filename, 'wb') as file:
                file.write(response.content)

            downloaded.append(filename)

        return downloaded

    def upload_images(self, image_urls):

        files = self.download_images(image_urls)

        upload_inputs = self.driver.find_elements(By.CSS_SELECTOR, 'input[type=file]')

        if upload_inputs:
            upload_inputs[0].send_keys('\n'.join(files))
            return

        dropzones = self.driver.find_elements(By.CSS_SELECTOR, '[class*=drop], [class*=upload]')

        if dropzones:
            actions = ActionChains(self.driver)
            actions.move_to_element(dropzones[0]).perform()


