from django.shortcuts import render
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .models import AutoVehicle
from .serializers import VehicleSerializer

try:
    from .extension.auto_filler import FormAutomation
except Exception:
    FormAutomation = None

try:
    from .extension.fb_group_poster import FacebookGroupPoster
except Exception:
    FacebookGroupPoster = None


@api_view(['GET'])
def vehicle_detail(request, pk):
    vehicle = AutoVehicle.objects.get(id=pk)
    serializer = VehicleSerializer(vehicle)
    return Response(serializer.data)


@api_view(['POST'])
def trigger_automation(request):
    if FormAutomation is None:
        return Response({'detail': 'Automation dependencies are unavailable.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

    vehicle_id = request.data.get('vehicle_id')
    url = request.data.get('url')

    automation = FormAutomation(vehicle_id=vehicle_id, target_url=url)
    automation.run()

    return Response({'status': 'success'})


@api_view(['POST'])
def trigger_fb_post(request):
    if FacebookGroupPoster is None:
        return Response({'detail': 'Facebook posting dependencies are unavailable.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

    vehicle_id = request.data.get('vehicle_id')
    group_url = request.data.get('group_url')

    poster = FacebookGroupPoster(vehicle_id=vehicle_id)
    poster.post_to_group(group_url)

    return Response({'status': 'facebook_posted'})
