from django.test import TestCase
from .models import VehicleAdsItem


class VehicleAdsItemModelTest(TestCase):
    def test_create_item(self):
        item = VehicleAdsItem.objects.create(name='Sample')
        self.assertEqual(item.name, 'Sample')
