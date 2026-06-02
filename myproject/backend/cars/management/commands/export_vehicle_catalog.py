import csv
import html
import zipfile
from pathlib import Path
from xml.etree.ElementTree import Element, SubElement, tostring

from django.conf import settings
from django.core.management.base import BaseCommand

from cars.models import Car
from cars.services.helpers import build_absolute_url, get_cloudinary_url


CATALOG_FIELDS = [
    "id",
    "vehicle_id",
    "item_group_id",
    "title",
    "description",
    "url",
    "make",
    "model",
    "year",
    "price",
    "currency",
    "availability",
    "state_of_vehicle",
    "condition",
    "mileage.value",
    "mileage.unit",
    "transmission",
    "body_style",
    "fuel_type",
    "exterior_color",
    "interior_color",
    "vin",
    "stock_number",
    "vehicle_type",
    "address",
    "city",
    "region",
    "country",
    "postal_code",
    "image[0].url",
]


def _clean(value):
    if value is None:
        return ""
    return str(value).replace("\r", " ").replace("\n", " ").strip()


def _map_fuel(value):
    value = (value or "").lower()
    if "hybrid" in value:
        return "HYBRID"
    if "diesel" in value:
        return "DIESEL"
    if "electric" in value or "ev" in value:
        return "ELECTRIC"
    if "octane" in value or "petrol" in value or "gas" in value:
        return "PETROL"
    return "OTHER"


def _map_transmission(value):
    value = (value or "").lower()
    if "auto" in value:
        return "AUTOMATIC"
    if "manual" in value:
        return "MANUAL"
    return "OTHER"


def _map_body_style(car):
    vehicle_type = (car.marketplace_vehicle_type or "").lower()
    model = (car.model_name or "").lower()
    title = (car.title or "").lower()
    combined = f"{vehicle_type} {model} {title}"
    if "suv" in combined:
        return "SUV"
    if "truck" in combined or "pickup" in combined:
        return "TRUCK"
    if "van" in combined:
        return "VAN"
    if "hatch" in combined:
        return "HATCHBACK"
    if "wagon" in combined:
        return "WAGON"
    if "coupe" in combined:
        return "COUPE"
    return "SEDAN"


def _map_vehicle_type(car):
    value = (car.marketplace_vehicle_type or "").lower()
    if value == "motorcycle":
        return "MOTORCYCLE"
    return "CAR_TRUCK"


def _car_url(car):
    return build_absolute_url(f"/cars/{car.pk}/")


def _image_url(car):
    return get_cloudinary_url(car.main_image) or _clean(car.image_url)


def car_to_catalog_row(car):
    description = car.generated_marketplace_copy or car.generated_post or car.features or car.title
    condition = "EXCELLENT" if car.marketplace_condition in ("new", "like_new") else "GOOD"
    state = "NEW" if car.marketplace_condition == "new" else "USED"

    return {
        "id": f"car-{car.pk}",
        "vehicle_id": f"car-{car.pk}",
        "item_group_id": f"{_clean(car.brand).lower()}-{_clean(car.model_name).lower()}",
        "title": _clean(f"{car.model_year} {car.brand} {car.model_name}")[:200],
        "description": _clean(description)[:5000],
        "url": _car_url(car),
        "make": _clean(car.brand),
        "model": _clean(car.model_name),
        "year": str(car.model_year or ""),
        "price": f"{float(car.price):.0f}" if car.price is not None else "",
        "currency": _clean(car.currency or "BDT"),
        "availability": "NOT_AVAILABLE" if car.is_sold else "AVAILABLE",
        "state_of_vehicle": state,
        "condition": condition,
        "mileage.value": str(car.mileage or 0),
        "mileage.unit": "KM",
        "transmission": _map_transmission(car.marketplace_transmission or car.transmission),
        "body_style": _map_body_style(car),
        "fuel_type": _map_fuel(car.marketplace_fuel_type or car.fuel_type),
        "exterior_color": _clean(car.marketplace_color_exterior or car.color),
        "interior_color": _clean(car.marketplace_color_interior or car.interior_color),
        "vin": _clean(car.marketplace_vin or car.chassis_number)[:50],
        "stock_number": _clean(car.chassis_number)[:100],
        "vehicle_type": _map_vehicle_type(car),
        "address": _clean(car.location),
        "city": "Dhaka" if "dhaka" in (car.location or "").lower() else "",
        "region": "Dhaka",
        "country": "BD",
        "postal_code": "",
        "image[0].url": _image_url(car),
    }


def demo_catalog_rows(count):
    demo = [
        ("Toyota", "Harrier", 2021, "Hybrid", "Automatic", "SUV", "Pearl White", 5850000),
        ("Toyota", "Aqua", 2020, "Hybrid", "Automatic", "HATCHBACK", "Silver", 2250000),
        ("Honda", "Vezel", 2021, "Hybrid", "Automatic", "SUV", "Black", 4650000),
        ("Nissan", "X-Trail", 2019, "Petrol", "Automatic", "SUV", "Grey", 3650000),
        ("Toyota", "Premio", 2018, "Petrol", "Automatic", "SEDAN", "White", 3350000),
        ("Honda", "Grace", 2019, "Hybrid", "Automatic", "SEDAN", "Blue", 2850000),
        ("Mazda", "Axela", 2018, "Petrol", "Automatic", "SEDAN", "Red", 2950000),
        ("Toyota", "Noah", 2020, "Hybrid", "Automatic", "VAN", "Pearl White", 4550000),
        ("Mitsubishi", "Outlander", 2019, "PHEV", "Automatic", "SUV", "Black", 4950000),
        ("Suzuki", "Swift", 2021, "Petrol", "Automatic", "HATCHBACK", "Yellow", 2150000),
    ]
    addresses = [
        ("House 12, Road 11, Block G, Banani", "Dhaka", "Dhaka", "1213"),
        ("Plot 6, Road 103, Gulshan 2", "Dhaka", "Dhaka", "1212"),
        ("House 22, Road 4, Dhanmondi", "Dhaka", "Dhaka", "1205"),
        ("Shop 4, Pragati Sarani, Baridhara", "Dhaka", "Dhaka", "1212"),
        ("Showroom 3, Airport Road, Uttara Sector 3", "Dhaka", "Dhaka", "1230"),
        ("184 CDA Avenue, GEC Circle", "Chattogram", "Chattogram", "4000"),
        ("Jhawtala Main Road, Cumilla Sadar", "Cumilla", "Chattogram", "3500"),
        ("Zindabazar Main Road", "Sylhet", "Sylhet", "3100"),
        ("KDA Avenue, Sonadanga", "Khulna", "Khulna", "9100"),
        ("Shaheb Bazar Road", "Rajshahi", "Rajshahi", "6000"),
    ]
    rows = []
    for index in range(count):
        make, model, year, fuel, transmission, body_style, color, price = demo[index % len(demo)]
        address, city, region, postal_code = addresses[index % len(addresses)]
        product_id = f"vehicle-demo-{index + 1:03d}"
        rows.append(
            {
                "id": product_id,
                "vehicle_id": product_id,
                "item_group_id": f"{make.lower()}-{model.lower()}",
                "title": f"{year} {make} {model}",
                "description": f"Demo catalogue vehicle for match-rate testing: {year} {make} {model}.",
                "url": build_absolute_url(f"/cars/demo-{index + 1:03d}/"),
                "make": make,
                "model": model,
                "year": str(year),
                "price": str(price),
                "currency": "BDT",
                "availability": "AVAILABLE",
                "state_of_vehicle": "USED",
                "condition": "GOOD",
                "mileage.value": str(18000 + (index * 3500)),
                "mileage.unit": "KM",
                "transmission": transmission.upper(),
                "body_style": body_style,
                "fuel_type": _map_fuel(fuel),
                "exterior_color": color,
                "interior_color": "Black",
                "vin": f"DEMOCHASSIS{index + 1:05d}",
                "stock_number": product_id,
                "vehicle_type": "CAR_TRUCK",
                "address": address,
                "city": city,
                "region": region,
                "country": "BD",
                "postal_code": postal_code,
                "image[0].url": f"https://placehold.co/1200x800.jpg?text={make}+{model}+{index + 1}",
            }
        )
    return rows


def write_csv(rows, output_path):
    with output_path.open("w", newline="", encoding="utf-8-sig") as file_obj:
        writer = csv.DictWriter(file_obj, fieldnames=CATALOG_FIELDS)
        writer.writeheader()
        writer.writerows(rows)


def write_xml(rows, output_path):
    rss = Element("rss", version="2.0")
    channel = SubElement(rss, "channel")
    SubElement(channel, "title").text = "Vehicle Catalog"
    SubElement(channel, "link").text = build_absolute_url("/")
    SubElement(channel, "description").text = "Vehicle catalog feed"

    for row in rows:
        item = SubElement(channel, "item")
        for field in CATALOG_FIELDS:
            tag = field.replace("[0]", "").replace(".", "_").replace("[", "_").replace("]", "")
            SubElement(item, tag).text = row.get(field, "")

    output_path.write_bytes(tostring(rss, encoding="utf-8", xml_declaration=True))


def write_xls(rows, output_path):
    all_rows = [CATALOG_FIELDS] + [[row.get(field, "") for field in CATALOG_FIELDS] for row in rows]
    table_rows = []
    for values in all_rows:
        cells = "".join(f"<td>{html.escape(_clean(value))}</td>" for value in values)
        table_rows.append(f"<tr>{cells}</tr>")
    html_doc = (
        '<html><head><meta charset="utf-8"></head><body>'
        f"<table>{''.join(table_rows)}</table>"
        "</body></html>"
    )
    output_path.write_text(html_doc, encoding="utf-8")


def _xlsx_col_name(index):
    name = ""
    while index:
        index, remainder = divmod(index - 1, 26)
        name = chr(65 + remainder) + name
    return name


def _xlsx_cell(row_index, col_index, value):
    ref = f"{_xlsx_col_name(col_index)}{row_index}"
    escaped = html.escape(_clean(value))
    return f'<c r="{ref}" t="inlineStr"><is><t>{escaped}</t></is></c>'


def write_xlsx(rows, output_path):
    all_rows = [CATALOG_FIELDS] + [[row.get(field, "") for field in CATALOG_FIELDS] for row in rows]
    sheet_rows = []
    for row_index, values in enumerate(all_rows, start=1):
        cells = "".join(_xlsx_cell(row_index, col_index, value) for col_index, value in enumerate(values, start=1))
        sheet_rows.append(f'<row r="{row_index}">{cells}</row>')

    sheet_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f"<sheetData>{''.join(sheet_rows)}</sheetData>"
        "</worksheet>"
    )
    workbook_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        '<sheets><sheet name="vehicles" sheetId="1" r:id="rId1"/></sheets></workbook>'
    )
    content_types = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        "</Types>"
    )
    root_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
        "</Relationships>"
    )
    workbook_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
        "</Relationships>"
    )

    with zipfile.ZipFile(output_path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("[Content_Types].xml", content_types)
        archive.writestr("_rels/.rels", root_rels)
        archive.writestr("xl/workbook.xml", workbook_xml)
        archive.writestr("xl/_rels/workbook.xml.rels", workbook_rels)
        archive.writestr("xl/worksheets/sheet1.xml", sheet_xml)


class Command(BaseCommand):
    help = "Export cars as a vehicle catalog file for Meta Commerce Manager upload."

    def add_arguments(self, parser):
        parser.add_argument(
            "--format",
            choices=["csv", "xml", "xls", "xlsx"],
            default="csv",
            help="Export file format.",
        )
        parser.add_argument(
            "--output",
            default="",
            help="Output file path. Defaults to backend/exports/vehicle_catalog.<format>.",
        )
        parser.add_argument(
            "--include-sold",
            action="store_true",
            help="Include sold vehicles as NOT_AVAILABLE.",
        )
        parser.add_argument(
            "--demo",
            action="store_true",
            help="Generate demo vehicle rows instead of reading the database.",
        )
        parser.add_argument(
            "--demo-count",
            type=int,
            default=10,
            help="Number of demo vehicles to generate with --demo.",
        )

    def handle(self, *args, **options):
        if not getattr(settings, "SITE_BASE_URL", ""):
            self.stdout.write(self.style.WARNING("SITE_BASE_URL is empty; exported vehicle URLs may be incomplete."))

        if options["demo"]:
            rows = demo_catalog_rows(max(options["demo_count"], 1))
        else:
            queryset = Car.objects.all().order_by("id")
            if not options["include_sold"]:
                queryset = queryset.filter(is_sold=False)
            rows = [car_to_catalog_row(car) for car in queryset]
        output_path = Path(options["output"] or (settings.BASE_DIR / "exports" / f"vehicle_catalog.{options['format']}"))
        if not output_path.is_absolute():
            output_path = settings.BASE_DIR / output_path
        output_path.parent.mkdir(parents=True, exist_ok=True)

        if options["format"] == "csv":
            write_csv(rows, output_path)
        elif options["format"] == "xml":
            write_xml(rows, output_path)
        elif options["format"] == "xls":
            write_xls(rows, output_path)
        else:
            write_xlsx(rows, output_path)

        missing_images = sum(1 for row in rows if not row.get("image[0].url"))
        if rows:
            self.stdout.write(self.style.SUCCESS(f"Exported {len(rows)} vehicles to {output_path}"))
        else:
            self.stdout.write(self.style.WARNING(f"No vehicles found. Created an empty upload template at {output_path}"))
        if missing_images:
            self.stdout.write(self.style.WARNING(f"{missing_images} vehicles have no image[0].url. Meta may reject those rows."))
