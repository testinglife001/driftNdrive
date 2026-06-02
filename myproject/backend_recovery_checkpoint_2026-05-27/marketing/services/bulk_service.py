# 📁 bulk_service.py
import csv
from .models import Product


def import_csv(file_path):
    with open(file_path) as f:
        reader = csv.DictReader(f)

        for row in reader:
            Product.objects.create(
                name=row["name"],
                brand=row["brand"],
                price=row["price"]
            )
            