from django.test import TestCase
from .models import MarketingItem


class MarketingItemModelTest(TestCase):
    def test_create_item(self):
        item = MarketingItem.objects.create(name='Sample')
        self.assertEqual(item.name, 'Sample')
