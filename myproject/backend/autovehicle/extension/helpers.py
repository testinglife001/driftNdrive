# autovehicle/extension/helpers.py
import random
import time
from selenium.webdriver.common.action_chains import ActionChains


class HumanActions:

    @staticmethod
    def type_like_human(element, text):
        element.clear()

        for char in str(text):
            element.send_keys(char)
            time.sleep(random.uniform(0.03, 0.12))

    @staticmethod
    def smooth_scroll(driver, element):
        driver.execute_script(
            "arguments[0].scrollIntoView({behavior: 'smooth', block: 'center'});",
            element
        )
        time.sleep(random.uniform(0.5, 1.5))

    @staticmethod
    def click(driver, element):
        ActionChains(driver).move_to_element(element).pause(0.3).click().perform()

