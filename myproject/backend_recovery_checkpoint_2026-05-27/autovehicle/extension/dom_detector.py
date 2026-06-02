# autovehicle/extension/dom_detector.py
from selenium.webdriver.common.by import By
from selenium.common.exceptions import NoSuchElementException

from .field_mapper import IntelligentFieldMapper


class DOMDetector:

    def __init__(self, driver):
        self.driver = driver

    def all_inputs(self):
        selectors = [
            'input',
            'textarea',
            'select',
            '[role="combobox"]',
            '[contenteditable="true"]',
            '.select__control',
        ]

        elements = []

        for selector in selectors:
            elements.extend(self.driver.find_elements(By.CSS_SELECTOR, selector))

        return elements

    def extract_metadata(self, element):
        attrs = [
            element.get_attribute('placeholder') or '',
            element.get_attribute('name') or '',
            element.get_attribute('id') or '',
            element.get_attribute('aria-label') or '',
        ]

        try:
            label = self.driver.execute_script(
                """
                const el = arguments[0];
                const label = document.querySelector(`label[for='${el.id}']`);
                return label ? label.innerText : '';
                """,
                element
            )

            attrs.append(label or '')

        except Exception:
            pass

        return ' '.join(attrs)

    def find_field(self, target_field):

        elements = self.all_inputs()

        for element in elements:
            try:
                metadata = self.extract_metadata(element)
                matched = IntelligentFieldMapper.match_field(metadata)

                if matched == target_field:
                    return element

            except Exception:
                continue

        return None


