from __future__ import annotations

from unittest.mock import AsyncMock, patch

from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from .models import Automobile


class AutomationEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        user_model = get_user_model()
        self.user = user_model.objects.create_user(
            email="automation-tester@example.com",
            password="testpass123",
        )
        self.client.force_authenticate(user=self.user)
        self.vehicle = Automobile.objects.create(
            title="Test vehicle",
            year=2022,
            make="Toyota",
            model="Axio",
        )

    def test_fill_form_contract(self):
        with patch("automobile.views.AutomobileAutomationService.fill_form", new_callable=AsyncMock) as mocked:
            mocked.return_value = {"success": True, "url": "https://example.com/form"}
            response = self.client.post(
                f"/api/automobile/{self.vehicle.id}/automation/",
                {"action": "fill_form", "url": "https://example.com/form"},
                format="json",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["success"], True)
        self.assertEqual(response.data["url"], "https://example.com/form")
        mocked.assert_awaited_once()

    def test_facebook_post_contract(self):
        with patch("automobile.views.AutomobileAutomationService.facebook_post", new_callable=AsyncMock) as mocked:
            mocked.return_value = {"success": True, "group_url": "https://facebook.com/groups/test"}
            response = self.client.post(
                f"/api/automobile/{self.vehicle.id}/automation/",
                {"action": "facebook_post", "group": "https://facebook.com/groups/test"},
                format="json",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["success"], True)
        self.assertEqual(response.data["group_url"], "https://facebook.com/groups/test")
        mocked.assert_awaited_once()

    def test_requires_target_for_fill_form(self):
        response = self.client.post(
            f"/api/automobile/{self.vehicle.id}/automation/",
            {"action": "fill_form"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("Missing url", response.data["message"])
