from django.test import TestCase
from .models import AutovehicleItem


class AutovehicleItemModelTest(TestCase):
    def test_create_item(self):
        item = AutovehicleItem.objects.create(name='Sample')
        self.assertEqual(item.name, 'Sample')
