# autovehicle/extension/auto_filler.py
import traceback

from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select

from autovehicle.models import AutoVehicle, AutomationLog

from .base_driver import BrowserDriver
from .dom_detector import DOMDetector
from .helpers import HumanActions
from .logger import logger
from .image_handler import ImageHandler


class FormAutomation:

    FIELD_ORDER = [
        'vehicle_type',
        'location',
        'year',
        'make',
        'model',
        'mileage',
        'body_type',
        'condition',
        'price',
        'fuel_type',
        'transmission',
        'description',
        'photos',
    ]

    def __init__(self, vehicle_id, target_url, browser='chrome'):
        self.vehicle = AutoVehicle.objects.get(id=vehicle_id)
        self.driver = BrowserDriver(browser).get_driver()
        self.detector = DOMDetector(self.driver)
        self.target_url = target_url

    def log(self, status, message):
        AutomationLog.objects.create(
            vehicle=self.vehicle,
            status=status,
            message=message,
        )

        logger.info(message)

    def fill_input(self, field_name, value):

        element = self.detector.find_field(field_name)

        if not element:
            self.log('warning', f'Field not found: {field_name}')
            return

        HumanActions.smooth_scroll(self.driver, element)

        tag = element.tag_name.lower()

        if tag == 'select':
            Select(element).select_by_visible_text(str(value))
            return

        if element.get_attribute('type') == 'radio':
            element.click()
            return

        HumanActions.type_like_human(element, value)

    def fill_vehicle_type(self):
        self.fill_input('vehicle_type', 'Car')

    def fill_location(self):
        self.fill_input('location', 'Dhaka, Bangladesh')

    def fill_year(self):
        self.fill_input('year', self.vehicle.year)

    def fill_make(self):
        self.fill_input('make', self.vehicle.make)

    def fill_model(self):
        self.fill_input('model', self.vehicle.model)

    def fill_mileage(self):
        self.fill_input('mileage', self.vehicle.mileage)

    def fill_body_type(self):
        self.fill_input('body_type', self.vehicle.body_type)

    def fill_condition(self):
        self.fill_input('condition', 'Excellent')

    def fill_price(self):
        clean_price = str(self.vehicle.price).replace(',', '')
        self.fill_input('price', clean_price)

    def fill_fuel_type(self):
        self.fill_input('fuel_type', self.vehicle.fuel_type)

    def fill_transmission(self):
        self.fill_input('transmission', 'Automatic')

    def fill_description(self):
        self.fill_input('description', self.vehicle.description)

    def fill_photos(self):
        handler = ImageHandler(self.driver)
        handler.upload_images(self.vehicle.image_urls)

    def run(self):

        try:
            self.driver.get(self.target_url)

            self.fill_vehicle_type()
            self.fill_location()
            self.fill_year()
            self.fill_make()
            self.fill_model()
            self.fill_mileage()
            self.fill_body_type()
            self.fill_condition()
            self.fill_price()
            self.fill_fuel_type()
            self.fill_transmission()
            self.fill_description()
            self.fill_photos()

            self.log('success', 'Automation completed successfully')

        except Exception as error:
            traceback.print_exc()

            self.driver.save_screenshot('automation_error.png')

            self.log('failed', str(error))

        finally:
            self.driver.quit()


