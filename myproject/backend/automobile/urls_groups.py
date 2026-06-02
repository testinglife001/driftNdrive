from django.urls import path
from django.http import JsonResponse


def groups_root(request):
    return JsonResponse({'detail': 'automobile groups stub'}, status=200)


urlpatterns = [
    path('groups-stub/', groups_root, name='automobile-groups-stub'),
]
