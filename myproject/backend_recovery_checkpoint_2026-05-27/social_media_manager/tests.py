from django.test import TestCase
from .models import SocialMediaManagerItem


class SocialMediaManagerItemModelTest(TestCase):
    def test_create_item(self):
        item = SocialMediaManagerItem.objects.create(name='Sample')
        self.assertEqual(item.name, 'Sample')
