from __future__ import annotations

from typing import Any, Dict

from automobile.models import Automobile


class AutoVehicleMediaService:
    """Compatibility wrapper for callers that import autovehicle.services.media_generation."""

    def __init__(self, automobile: Automobile | None = None):
        self.automobile = automobile

    def build_caption(self, vehicle: Automobile | None = None) -> str:
        vehicle = vehicle or self.automobile
        if vehicle is None:
            return ""
        parts = [
            f"{getattr(vehicle, 'year', '')} {getattr(vehicle, 'make', '')} {getattr(vehicle, 'model', '')}".strip(),
            f"Mileage: {getattr(vehicle, 'mileage', '')}".strip(),
            f"Fuel Type: {getattr(vehicle, 'fuel_type', '')}".strip(),
            f"Transmission: {getattr(vehicle, 'transmission', '')}".strip(),
            f"Price: {getattr(vehicle, 'formatted_price', getattr(vehicle, 'price', ''))}".strip(),
            f"Location: {getattr(vehicle, 'location', '')}".strip(),
            getattr(vehicle, 'description', '') or '',
        ]
        return "\n".join(part for part in parts if part).strip()

    def build_package(self, vehicle: Automobile | None = None) -> Dict[str, Any]:
        vehicle = vehicle or self.automobile
        if vehicle is None:
            return {}
        return {
            "caption": self.build_caption(vehicle),
            "title": getattr(vehicle, "title", "") or getattr(vehicle, "display_name", ""),
            "description": getattr(vehicle, "description", ""),
            "image_urls": list(getattr(vehicle, "get_all_image_urls", lambda: [])()),
        }

    def generate_package(self, vehicle: Automobile | None = None) -> Dict[str, Any]:
        return self.build_package(vehicle)

    def generate_content(self, vehicle: Automobile | None = None) -> Dict[str, Any]:
        return self.build_package(vehicle)
