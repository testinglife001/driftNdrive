from django.test import TestCase
from .models import ScreenshotsItem


class ScreenshotsItemModelTest(TestCase):
    def test_create_item(self):
        item = ScreenshotsItem.objects.create(name='Sample')
        self.assertEqual(item.name, 'Sample')
