from django.core.management.base import BaseCommand
from django.db import connection, transaction


class Command(BaseCommand):
    help = "Remove stale social_django migration records that are not present in the installed package."

    legacy_migrations = (
        ("default", "0001_initial"),
        ("social_auth", "0001_initial"),
        ("social_auth", "0002_add_related_name"),
        ("social_auth", "0003_alter_email_max_length"),
        ("social_auth", "0004_auto_20160423_0400"),
        ("social_auth", "0005_auto_20160727_2333"),
    )
    baseline_social_django_migrations = (
        "0001_initial",
        "0002_add_related_name",
        "0003_alter_email_max_length",
        "0004_auto_20160423_0400",
        "0005_auto_20160727_2333",
    )
    stale_migrations = (
        "0016_alter_usersocialauth_extra_data",
        "0017_usersocialauth_user_social_auth_uid_required",
    )

    def handle(self, *args, **options):
        inserted = []
        with connection.cursor() as cursor:
            cursor.execute(
                f"""
                DELETE FROM django_migrations
                WHERE app = %s
                  AND name IN ({', '.join(['%s'] * len(self.baseline_social_django_migrations))})
                """,
                ["social_django", *self.baseline_social_django_migrations],
            )
            removed_social_django = cursor.rowcount

            for app_label, name in self.legacy_migrations:
                cursor.execute(
                    """
                    SELECT 1
                    FROM django_migrations
                    WHERE app = %s AND name = %s
                    """,
                    [app_label, name],
                )
                if cursor.fetchone() is None:
                    cursor.execute(
                        """
                        INSERT INTO django_migrations (app, name, applied)
                        VALUES (%s, %s, CURRENT_TIMESTAMP)
                        """,
                        [app_label, name],
                    )
                    inserted.append(f"{app_label}.{name}")

            cursor.execute(
                """
                SELECT name
                FROM django_migrations
                WHERE app = %s
                  AND name IN (%s, %s)
                ORDER BY name
                """,
                ["social_django", *self.stale_migrations],
            )
            existing = [row[0] for row in cursor.fetchall()]

        if not existing:
            if inserted:
                self.stdout.write(
                    self.style.SUCCESS(
                        f"Restored missing legacy migration record(s): {', '.join(inserted)}; "
                        f"removed {removed_social_django} overlapping social_django baseline record(s)"
                    )
                )
            else:
                self.stdout.write(
                    self.style.SUCCESS(
                        f"No stale social_django migration records found. Removed {removed_social_django} overlapping baseline record(s)."
                    )
                )
            return

        with transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    DELETE FROM django_migrations
                    WHERE app = %s
                      AND name IN (%s, %s)
                    """,
                    ["social_django", *self.stale_migrations],
                )
                deleted = cursor.rowcount

        self.stdout.write(
            self.style.SUCCESS(
                f"Restored legacy: {', '.join(inserted) if inserted else 'none'}; "
                f"removed {deleted} stale social_django migration record(s): {', '.join(existing)}; "
                f"removed {removed_social_django} overlapping social_django baseline record(s)"
            )
        )
