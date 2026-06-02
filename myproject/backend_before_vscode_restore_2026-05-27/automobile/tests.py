from django.test import TestCase
from .models import AutomobileItem


class AutomobileItemModelTest(TestCase):
    def test_create_item(self):
        item = AutomobileItem.objects.create(name='Sample')
        self.assertEqual(item.name, 'Sample')
