from django.test import TestCase
from .models import EngagementItem


class EngagementItemModelTest(TestCase):
    def test_create_item(self):
        item = EngagementItem.objects.create(name='Sample')
        self.assertEqual(item.name, 'Sample')
