from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("automobile", "0004_delete_facebookgroup_delete_marketplaceaccount_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="automobile",
            name="mileage",
            field=models.CharField(blank=True, default="", max_length=120),
        ),
        migrations.AddField(
            model_name="automobile",
            name="body_type",
            field=models.CharField(blank=True, default="Small Car", max_length=120),
        ),
        migrations.AddField(
            model_name="automobile",
            name="condition",
            field=models.CharField(blank=True, default="Excellent", max_length=120),
        ),
        migrations.AddField(
            model_name="automobile",
            name="fuel_type",
            field=models.CharField(blank=True, default="Petrol", max_length=120),
        ),
        migrations.AddField(
            model_name="automobile",
            name="transmission",
            field=models.CharField(blank=True, default="Automatic", max_length=120),
        ),
        migrations.AddIndex(
            model_name="automobile",
            index=models.Index(fields=["status", "created_at"], name="automobile_status_created_idx"),
        ),
        migrations.AddIndex(
            model_name="automobile",
            index=models.Index(fields=["year", "make", "model"], name="automobile_year_make_model_idx"),
        ),
        migrations.AddIndex(
            model_name="automobile",
            index=models.Index(fields=["vehicle_type", "location"], name="automobile_type_location_idx"),
        ),
    ]

