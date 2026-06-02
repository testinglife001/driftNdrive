from django.urls import path
from django.http import JsonResponse


def admin_api_root(request):
    return JsonResponse({'detail': 'leads admin api stub'}, status=200)


urlpatterns = [
    path('', admin_api_root, name='leads-admin-api-root'),
]
