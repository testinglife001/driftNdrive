from django.test import TestCase
from .models import ProspectingItem


class ProspectingItemModelTest(TestCase):
    def test_create_item(self):
        item = ProspectingItem.objects.create(name='Sample')
        self.assertEqual(item.name, 'Sample')
