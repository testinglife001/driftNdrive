from django.test import TestCase
from .models import MediaItem


class MediaItemModelTest(TestCase):
    def test_create_item(self):
        item = MediaItem.objects.create(name='Sample')
        self.assertEqual(item.name, 'Sample')
