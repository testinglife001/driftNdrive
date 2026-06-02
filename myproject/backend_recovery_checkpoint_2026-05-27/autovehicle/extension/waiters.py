# autovehicle/extension/waiters.py
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC


class Waiters:

    @staticmethod
    def wait_visible(driver, locator, timeout=20):
        return WebDriverWait(driver, timeout).until(
            EC.visibility_of_element_located(locator)
        )

    @staticmethod
    def wait_clickable(driver, locator, timeout=20):
        return WebDriverWait(driver, timeout).until(
            EC.element_to_be_clickable(locator)
        )

    @staticmethod
    def wait_present(driver, locator, timeout=20):
        return WebDriverWait(driver, timeout).until(
            EC.presence_of_element_located(locator)
        )

