from django.core.management.base import BaseCommand
from django.db import connection, transaction


class Command(BaseCommand):
    help = "Remove stale social_django migration records that are not present in the installed package."

    stale_migrations = (
        "0016_alter_usersocialauth_extra_data",
        "0017_usersocialauth_user_social_auth_uid_required",
    )

    def handle(self, *args, **options):
        with connection.cursor() as cursor:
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
            self.stdout.write(self.style.SUCCESS("No stale social_django migration records found."))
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
                f"Removed {deleted} stale social_django migration record(s): {', '.join(existing)}"
            )
        )
