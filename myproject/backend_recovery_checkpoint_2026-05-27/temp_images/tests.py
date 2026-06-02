from django.test import TestCase
from .models import TempImagesItem


class TempImagesItemModelTest(TestCase):
    def test_create_item(self):
        item = TempImagesItem.objects.create(name='Sample')
        self.assertEqual(item.name, 'Sample')
