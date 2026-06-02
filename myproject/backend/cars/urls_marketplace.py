from django.urls import path
from django.http import JsonResponse


def marketplace_placeholder(request):
    return JsonResponse({'detail': 'Marketplace routes restored in compatibility mode.'}, status=200)


urlpatterns = [
    path('', marketplace_placeholder, name='cars-marketplace-root'),
]
