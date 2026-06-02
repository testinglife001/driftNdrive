import asyncio
from django.shortcuts import render
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status, permissions

from .models import AutoVehicle
from .serializers import VehicleSerializer
from .extension.playwright_automation import PlaywrightAutomation

@api_view(['GET'])
def vehicle_detail(request, pk):
    vehicle = AutoVehicle.objects.get(id=pk)
    serializer = VehicleSerializer(vehicle)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def trigger_automation(request):
    automobile_id = request.data.get('automobile_id') or request.data.get('vehicle_id')
    url = request.data.get('url') or "https://www.facebook.com/marketplace/create/vehicle"

    if not automobile_id:
        return Response({'error': 'automobile_id is required'}, status=status.HTTP_400_BAD_REQUEST)

    automation = PlaywrightAutomation(automobile_id)
    # Running async in a sync view for simplicity here, 
    # ideally should be a background task (Celery)
    asyncio.run(automation.fill_marketplace_listing(url))

    return Response({'status': 'success', 'message': 'Marketplace automation triggered'})


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def trigger_fb_post(request):
    automobile_id = request.data.get('automobile_id') or request.data.get('vehicle_id')
    group_url = request.data.get('group_url')

    if not automobile_id or not group_url:
        return Response({'error': 'automobile_id and group_url are required'}, status=status.HTTP_400_BAD_REQUEST)

    automation = PlaywrightAutomation(automobile_id)
    asyncio.run(automation.post_to_group(group_url))

    return Response({'status': 'facebook_posted', 'message': 'Group post automation triggered'})
