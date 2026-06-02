from django.test import TestCase
from .models import AccountsItem


class AccountsItemModelTest(TestCase):
    def test_create_item(self):
        item = AccountsItem.objects.create(name='Sample')
        self.assertEqual(item.name, 'Sample')
