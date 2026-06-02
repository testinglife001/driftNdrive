# cars/management/commands/sync_cars_batch.py:
# cars/management/commands/sync_cars_batch.py
from django.core.management.base import BaseCommand
from cars.models import Car
from cars.tasks import sync_catalog_task

class Command(BaseCommand):
    help = 'Sync all unsynced cars to Meta Catalog via Celery'

    def handle(self, *args, **kwargs):
        unsynced_cars = Car.objects.filter(meta_catalog_item_id__isnull=True)
        total = unsynced_cars.count()
        if total == 0:
            self.stdout.write(self.style.SUCCESS("All cars are already synced!"))
            return

        self.stdout.write(f"Found {total} unsynced cars. Dispatching tasks...")

        for car in unsynced_cars:
            sync_catalog_task.delay(car.pk)
            self.stdout.write(f"Queued sync task for Car ID: {car.id} - {car.title}")

        self.stdout.write(self.style.SUCCESS(f"All {total} cars have been queued."))
