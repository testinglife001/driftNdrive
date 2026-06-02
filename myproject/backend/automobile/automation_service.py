from __future__ import annotations

from typing import Any


class AutomobileAutomationService:
    def __init__(self, config=None):
        self.config = config

    async def fill_form(self, automobile_id: int, target_url: str) -> dict[str, Any]:
        from .extension import fill_automobile_form

        return await fill_automobile_form(automobile_id, target_url, config=self.config)

    async def facebook_post(self, automobile_id: int, group_url: str) -> dict[str, Any]:
        from .extension import BrowserSession, FacebookGroupPoster

        poster = FacebookGroupPoster(automobile_id, config=self.config)
        async with BrowserSession(config=self.config) as session:
            page = await session.open(group_url)
            return await poster.post_to_group(page, group_url)

