from django.test import TestCase
from .models import LeadsItem


class LeadsItemModelTest(TestCase):
    def test_create_item(self):
        item = LeadsItem.objects.create(name='Sample')
        self.assertEqual(item.name, 'Sample')
