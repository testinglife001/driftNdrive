from django.test import TestCase
from .models import VenvItem


class VenvItemModelTest(TestCase):
    def test_create_item(self):
        item = VenvItem.objects.create(name='Sample')
        self.assertEqual(item.name, 'Sample')
