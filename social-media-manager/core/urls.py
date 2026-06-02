config/urls.py

from django.urls import path, include

urlpatterns = [

    path("api/accounts/", include("apps.accounts.urls")),
    path("api/organizations/", include("apps.organizations.urls")),
    path("api/dealerships/", include("apps.dealerships.urls")),
    path("api/social/", include("apps.social.urls")),
    path("api/posts/", include("apps.posts.urls")),
    path("api/campaigns/", include("apps.campaigns.urls")),
    path("api/media/", include("apps.media.urls")),
    path("api/analytics/", include("apps.analytics.urls")),
    path("api/integrations/", include("apps.integrations.urls")),
    path("api/notifications/", include("apps.notifications.urls")),

]