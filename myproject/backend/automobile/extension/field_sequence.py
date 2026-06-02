from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(slots=True, frozen=True)
class FieldSpec:
    key: str
    label: str
    synonyms: tuple[str, ...] = field(default_factory=tuple)
    kind: str = "text"
    required: bool = True
    injected_if_missing: bool = False
    value_options: tuple[str, ...] = field(default_factory=tuple)


AUTOMATION_FIELD_SEQUENCE: list[FieldSpec] = [
    FieldSpec("vehicle_type", "Vehicle Type", ("vehicle", "car type", "body style"), kind="choice", value_options=("Car", "Van")),
    FieldSpec("location", "Location", ("city", "address", "place"), kind="text"),
    FieldSpec("year", "Year", ("model year", "manufacture year"), kind="text"),
    FieldSpec("make", "Make", ("brand", "manufacturer"), kind="text"),
    FieldSpec("model", "Model", ("variant", "trim"), kind="text"),
    FieldSpec("mileage", "Mileage", ("odometer", "km driven", "distance", "miles"), kind="text", injected_if_missing=True),
    FieldSpec("body_type", "Body Type", ("body", "body style", "car type"), kind="choice", injected_if_missing=True, value_options=("Small Car", "Van", "SUV", "Sedan", "Hatchback")),
    FieldSpec("condition", "Condition", ("state", "quality", "condition"), kind="choice", injected_if_missing=True, value_options=("Excellent", "Good", "Fair", "Used")),
    FieldSpec("price", "Price", ("amount", "cost", "asking price"), kind="text"),
    FieldSpec("fuel_type", "Fuel Type", ("fuel", "fuel kind", "fuel type"), kind="choice", injected_if_missing=True, value_options=("Petrol", "Diesel", "Hybrid", "CNG", "Electric")),
    FieldSpec("transmission", "Transmission", ("gear", "gearbox"), kind="choice", injected_if_missing=True, value_options=("Automatic", "Manual", "CVT")),
    FieldSpec("description", "Description", ("details", "about", "content"), kind="textarea"),
    FieldSpec("photos", "Photos", ("images", "pictures", "upload"), kind="files", injected_if_missing=True),
]


def field_order() -> list[str]:
    return [item.key for item in AUTOMATION_FIELD_SEQUENCE]

