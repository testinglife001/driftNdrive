from django.test import TestCase
from .models import MediasItem


class MediasItemModelTest(TestCase):
    def test_create_item(self):
        item = MediasItem.objects.create(name='Sample')
        self.assertEqual(item.name, 'Sample')
