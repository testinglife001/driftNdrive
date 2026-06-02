from django.urls import path
from django.http import JsonResponse


def collaboration_root(request):
    return JsonResponse({'detail': 'collaboration stub'}, status=200)


urlpatterns = [
    path('', collaboration_root, name='collaboration-root'),
]
