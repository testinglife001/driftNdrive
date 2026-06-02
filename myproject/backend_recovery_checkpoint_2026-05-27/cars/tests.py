from django.test import TestCase
from .models import CarsItem


class CarsItemModelTest(TestCase):
    def test_create_item(self):
        item = CarsItem.objects.create(name='Sample')
        self.assertEqual(item.name, 'Sample')
