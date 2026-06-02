"""
Account Manager for FB Group Stealth Bot.
Handles account rotation, health scoring, and quarantine management.
"""
import random
import logging
from datetime import timedelta
from django.utils import timezone
from django.db.models import Q

from ..models_groups import FbAccount, GroupComplianceLog

logger = logging.getLogger(__name__)


class AccountManager:
    """Manage pool of FB accounts for stealth posting."""

    @classmethod
    def get_available_account(cls):
        """
        Get the healthiest available account.
        Prioritizes: health_score > last_used_at > total_success
        """
        now = timezone.now()

        # Find active accounts not in quarantine
        accounts = FbAccount.objects.filter(
            Q(status="active") | Q(status="quarantine", quarantine_until__lte=now)
        ).order_by("-health_score", "last_used_at", "-total_success")

        if not accounts.exists():
            logger.warning("No available accounts found")
            return None

        # Pick from top 3 to add some randomness
        top_accounts = list(accounts[:3])
        selected = random.choice(top_accounts)

        # Update last used
        selected.last_used_at = now
        selected.save(update_fields=["last_used_at"])

        logger.info(f"Selected account: {selected.name} (health={selected.health_score})")
        return selected

    @classmethod
    def get_account_health_report(cls):
        """Get health report for all accounts."""
        accounts = FbAccount.objects.all().order_by("-health_score")
        return [
            {
                "id": acc.id,
                "name": acc.name,
                "status": acc.status,
                "health_score": acc.health_score,
                "total_posts": acc.total_posts,
                "total_success": acc.total_success,
                "success_rate": (acc.total_success / max(acc.total_posts, 1)) * 100,
                "last_used_at": acc.last_used_at,
                "quarantine_until": acc.quarantine_until,
            }
            for acc in accounts
        ]

    @classmethod
    def rotate_account(cls, exclude_account_id=None):
        """Get a different account than the one specified."""
        now = timezone.now()
        queryset = FbAccount.objects.filter(
            Q(status="active") | Q(status="quarantine", quarantine_until__lte=now)
        )
        if exclude_account_id:
            queryset = queryset.exclude(id=exclude_account_id)

        accounts = list(queryset.order_by("-health_score", "last_used_at")[:3])
        if not accounts:
            return None

        selected = random.choice(accounts)
        selected.last_used_at = now
        selected.save(update_fields=["last_used_at"])
        return selected

    @classmethod
    def release_account_from_quarantine(cls):
        """Auto-release accounts whose quarantine has expired."""
        now = timezone.now()
        released = FbAccount.objects.filter(
            status="quarantine",
            quarantine_until__lte=now,
        ).update(status="active", quarantine_until=None)

        if released:
            logger.info(f"Released {released} accounts from quarantine")
        return released

    @classmethod
    def record_proxy_failure(cls, account_id, proxy_url):
        """Record a proxy failure and potentially rotate proxy."""
        try:
            account = FbAccount.objects.get(pk=account_id)
            account.health_score = max(0, account.health_score - 10)
            account.save(update_fields=["health_score"])

            GroupComplianceLog.objects.create(
                account=account,
                event_type="proxy_failed",
                details={"proxy_url": proxy_url},
            )
            logger.warning(f"Proxy failure recorded for account {account.name}")
        except FbAccount.DoesNotExist:
            pass

    @classmethod
    def load_accounts_from_settings(cls):
        """Load account pool from Django settings if configured."""
        from django.conf import settings
        account_pool = getattr(settings, "FB_ACCOUNTS_POOL", [])

        created = 0
        for acc_data in account_pool:
            account, was_created = FbAccount.objects.get_or_create(
                name=acc_data.get("name"),
                defaults={
                    "username": acc_data.get("username", ""),
                    "session_path": acc_data.get("session_path", ""),
                    "proxy_url": acc_data.get("proxy_url", ""),
                }
            )
            if was_created:
                created += 1

        if created:
            logger.info(f"Created {created} new accounts from settings")
        return created

