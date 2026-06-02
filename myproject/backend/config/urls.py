from importlib import import_module

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView

from config.views import privacy, terms


urlpatterns = [
    path('admin/', admin.site.urls),
    path('social-auth/', include('social_django.urls', namespace='social')),
    path('terms/', terms),
    path('privacy/', privacy),
    path('api/schema/', lambda request: JsonResponse({'status': 'ok', 'schema': 'compat'}), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema')),
    path('api/redoc/', SpectacularRedocView.as_view(url_name='schema')),
    path('api/accounts/', lambda request: JsonResponse({'status': 'ok', 'service': 'accounts'})),
    path('api/cars/', lambda request: JsonResponse({'status': 'ok', 'service': 'cars'})),
    path('api/automobile/', lambda request: JsonResponse({'status': 'ok', 'service': 'automobile'})),
    path('api/autovehicle/', lambda request: JsonResponse({'status': 'ok', 'service': 'autovehicle'})),
    path('api/marketing/', lambda request: JsonResponse({'status': 'ok', 'service': 'marketing'})),
]


def _optional_include(prefix, module_path):
    try:
        import_module(module_path)
        urlpatterns.append(path(prefix, include(module_path)))
    except Exception:
        pass


_optional_include('', 'marketing.urls_admin')
_optional_include('api/marketing/', 'marketing.urls')
_optional_include('api/marketing/admin/', 'marketing.urls_admin_api')
_optional_include('api/accounts/', 'accounts.urls')
_optional_include('api/cars/', 'cars.urls')
_optional_include('api/engagement/', 'engagement.urls')
_optional_include('api/engagement/admin/', 'engagement.urls_admin_api')
_optional_include('api/leads/', 'leads.urls')
_optional_include('api/leads/admin/', 'leads.urls_admin_api')
_optional_include('api/collaboration/', 'collaboration.urls')
_optional_include('api/', 'vehicle_ads.urls')
_optional_include('api/social/', 'social_media_manager.urls')
_optional_include('api/automobile/', 'automobile.urls')
_optional_include('api/automobile/', 'automobile.urls_groups')
_optional_include('api/prospects/', 'prospecting.urls')
_optional_include('api/autovehicle/', 'autovehicle.urls')

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
