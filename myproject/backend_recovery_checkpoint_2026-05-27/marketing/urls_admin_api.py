from django.urls import path
from django.http import JsonResponse


def admin_api_root(request):
    return JsonResponse({'detail': 'marketing admin api stub'}, status=200)


urlpatterns = [
    path('', admin_api_root, name='marketing-admin-api-root'),
]
