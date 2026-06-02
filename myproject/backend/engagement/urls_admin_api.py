from django.urls import path
from django.http import JsonResponse


def admin_api_root(request):
    return JsonResponse({'detail': 'engagement admin api stub'}, status=200)


urlpatterns = [
    path('', admin_api_root, name='engagement-admin-api-root'),
]
