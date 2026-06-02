"""
Queue service for Marketplace listings with rate limiting and scheduling.
"""
import logging
from django.utils import timezone
from datetime import timedelta

from ..models_marketplace import MarketplaceListing, MarketplaceListingStatus, MarketplaceAccount

logger = logging.getLogger(__name__)


class MarketplaceQueue:
    """
    Manages the queue of vehicles waiting to be listed on Marketplace.
    """

    @staticmethod
    def enqueue(automobile, platform="facebook", scheduled_for=None, account=None):
        """
        Add an automobile to the Marketplace listing queue.
        """
        # Check if already queued or processing
        existing = MarketplaceListing.objects.filter(
            automobile=automobile,
            platform=platform,
            status__in=[
                MarketplaceListingStatus.QUEUED,
                MarketplaceListingStatus.PROCESSING,
                MarketplaceListingStatus.PENDING_REVIEW,
            ]
        ).first()

        if existing:
            logger.info(f"Automobile {automobile.id} already in queue: {existing.status}")
            return existing

        # Get vehicle specs from related Car if available
        car = getattr(automobile, 'car', None)

        listing = MarketplaceListing.objects.create(
            automobile=automobile,
            platform=platform,
            status=MarketplaceListingStatus.QUEUED,
            scheduled_for=scheduled_for or timezone.now(),
            title=automobile.title,
            price=getattr(car, 'price', None) if car else None,
            year=getattr(car, 'model_year', None) if car else None,
            make=getattr(car, 'brand', '') if car else '',
            model=getattr(car, 'model_name', '') if car else '',
            mileage=getattr(car, 'mileage', None) if car else None,
            fuel_type=getattr(car, 'fuel_type', '') if car else '',
            transmission=getattr(car, 'transmission', '') if car else '',
            color=getattr(car, 'color', '') if car else '',
            location=getattr(car, 'location', '') if car else '',
            image_urls=automobile.image_urls or [],
            primary_image_url=automobile.primary_image.url if automobile.primary_image else "",
        )

        logger.info(f"Enqueued automobile {automobile.id} for Marketplace listing")
        return listing

    @staticmethod
    def get_next_pending(platform="facebook", limit=1):
        """
        Get the next listing(s) ready to be processed.
        Respects scheduled_for time and rate limits.
        """
        now = timezone.now()

        listings = MarketplaceListing.objects.filter(
            platform=platform,
            status=MarketplaceListingStatus.QUEUED,
            scheduled_for__lte=now,
        ).order_by("scheduled_for", "created_at")[:limit]

        return list(listings)

    @staticmethod
    def get_available_account():
        """
        Get an available account for posting.
        Respects daily limits and cooldown periods.
        """
        accounts = MarketplaceAccount.objects.filter(is_active=True, is_banned=False)

        for account in accounts:
            if account.is_available():
                # Check cooldown (min 10 minutes between listings)
                if account.last_used_at:
                    cooldown_end = account.last_used_at + timedelta(minutes=10)
                    if timezone.now() < cooldown_end:
                        continue
                return account

        return None

    @staticmethod
    def reschedule_failed(listing, delay_minutes=30):
        """
        Reschedule a failed listing for retry.
        """
        if listing.should_retry():
            listing.status = MarketplaceListingStatus.QUEUED
            listing.scheduled_for = timezone.now() + timedelta(minutes=delay_minutes)
            listing.save()
            logger.info(f"Rescheduled listing {listing.id} for retry in {delay_minutes}m")
            return True
        else:
            logger.warning(f"Listing {listing.id} exhausted retries")
            return False

    @staticmethod
    def get_stats(platform="facebook", days=7):
        """
        Get queue statistics for dashboard.
        """
        from django.db.models import Count, Q

        since = timezone.now() - timedelta(days=days)

        stats = MarketplaceListing.objects.filter(
            platform=platform,
            created_at__gte=since
        ).aggregate(
            total=Count('id'),
            published=Count('id', filter=Q(status=MarketplaceListingStatus.PUBLISHED)),
            failed=Count('id', filter=Q(status=MarketplaceListingStatus.FAILED)),
            pending=Count('id', filter=Q(status=MarketplaceListingStatus.QUEUED)),
            processing=Count('id', filter=Q(status=MarketplaceListingStatus.PROCESSING)),
        )

        return stats


def get_pending_listings(limit=3):
    """
    Celery-friendly function to get pending listings.
    """
    return MarketplaceQueue.get_next_pending(limit=limit)

