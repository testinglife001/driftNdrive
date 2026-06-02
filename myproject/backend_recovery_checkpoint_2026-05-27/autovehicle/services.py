# autovehicle/services.py

from .models import AutoVehicle


class VehicleService:

    @staticmethod
    def get_vehicle(vehicle_id: int):
        return AutoVehicle.objects.get(id=vehicle_id)
    
