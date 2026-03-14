from models.schemas import EmergencyUnit, UnitType, UnitStatus, Coordinates
from typing import Dict, List, Optional
import copy

# Pre-seeded emergency units across the city
_INITIAL_UNITS = [
    EmergencyUnit(id="AMB-01", type=UnitType.AMBULANCE,   name="Ambulance Alpha",  status=UnitStatus.AVAILABLE, location=Coordinates(lat=28.710, lng=77.090), location_name="Hospital A"),
    EmergencyUnit(id="AMB-02", type=UnitType.AMBULANCE,   name="Ambulance Bravo",  status=UnitStatus.AVAILABLE, location=Coordinates(lat=28.690, lng=77.115), location_name="Hospital B"),
    EmergencyUnit(id="AMB-03", type=UnitType.AMBULANCE,   name="Ambulance Charlie",status=UnitStatus.AVAILABLE, location=Coordinates(lat=28.700, lng=77.100), location_name="Central Hub"),
    EmergencyUnit(id="FT-01",  type=UnitType.FIRE_TRUCK,  name="Fire Engine 1",    status=UnitStatus.AVAILABLE, location=Coordinates(lat=28.715, lng=77.110), location_name="Fire Dept 1"),
    EmergencyUnit(id="FT-02",  type=UnitType.FIRE_TRUCK,  name="Fire Engine 2",    status=UnitStatus.AVAILABLE, location=Coordinates(lat=28.685, lng=77.085), location_name="Fire Dept 2"),
    EmergencyUnit(id="FT-03",  type=UnitType.FIRE_TRUCK,  name="Fire Ladder 1",    status=UnitStatus.AVAILABLE, location=Coordinates(lat=28.715, lng=77.110), location_name="Fire Dept 1"),
    EmergencyUnit(id="POL-01", type=UnitType.POLICE,      name="Police Unit Alpha", status=UnitStatus.AVAILABLE, location=Coordinates(lat=28.705, lng=77.095), location_name="Police HQ"),
    EmergencyUnit(id="POL-02", type=UnitType.POLICE,      name="Police Unit Bravo", status=UnitStatus.AVAILABLE, location=Coordinates(lat=28.705, lng=77.095), location_name="Police HQ"),
    EmergencyUnit(id="POL-03", type=UnitType.POLICE,      name="Police Unit Charlie",status=UnitStatus.AVAILABLE,location=Coordinates(lat=28.720, lng=77.100), location_name="Station North"),
    EmergencyUnit(id="RES-01", type=UnitType.RESCUE,      name="Rescue Squad 1",   status=UnitStatus.AVAILABLE, location=Coordinates(lat=28.700, lng=77.140), location_name="Station East"),
    EmergencyUnit(id="RES-02", type=UnitType.RESCUE,      name="Rescue Squad 2",   status=UnitStatus.AVAILABLE, location=Coordinates(lat=28.680, lng=77.100), location_name="Station South"),
]

# Required units per incident type
INCIDENT_UNIT_REQUIREMENTS = {
    "fire":     [UnitType.FIRE_TRUCK, UnitType.AMBULANCE],
    "medical":  [UnitType.AMBULANCE],
    "accident": [UnitType.AMBULANCE, UnitType.POLICE],
    "flood":    [UnitType.RESCUE, UnitType.AMBULANCE],
    "collapse": [UnitType.RESCUE, UnitType.AMBULANCE, UnitType.FIRE_TRUCK],
    "crime":    [UnitType.POLICE, UnitType.AMBULANCE],
}

class ResourcePool:
    def __init__(self):
        self.units: Dict[str, EmergencyUnit] = {u.id: copy.deepcopy(u) for u in _INITIAL_UNITS}

    def get_all(self) -> List[EmergencyUnit]:
        return list(self.units.values())

    def get_available(self, unit_type: Optional[UnitType] = None) -> List[EmergencyUnit]:
        units = [u for u in self.units.values() if u.status == UnitStatus.AVAILABLE]
        if unit_type:
            units = [u for u in units if u.type == unit_type]
        return units

    def get_units_for_incident(self, incident_type: str) -> List[EmergencyUnit]:
        """Get best available units for a given incident type."""
        required_types = INCIDENT_UNIT_REQUIREMENTS.get(incident_type, [UnitType.AMBULANCE])
        selected = []
        for unit_type in required_types:
            available = self.get_available(unit_type)
            if available:
                selected.append(available[0])
        return selected

    def assign_unit(self, unit_id: str) -> bool:
        if unit_id in self.units and self.units[unit_id].status == UnitStatus.AVAILABLE:
            self.units[unit_id].status = UnitStatus.DISPATCHED
            return True
        return False

    def release_unit(self, unit_id: str):
        if unit_id in self.units:
            self.units[unit_id].status = UnitStatus.AVAILABLE

    def get_unit(self, unit_id: str) -> Optional[EmergencyUnit]:
        return self.units.get(unit_id)

    def stats(self) -> Dict:
        all_units = list(self.units.values())
        return {
            "total": len(all_units),
            "available": sum(1 for u in all_units if u.status == UnitStatus.AVAILABLE),
            "dispatched": sum(1 for u in all_units if u.status == UnitStatus.DISPATCHED),
            "on_scene": sum(1 for u in all_units if u.status == UnitStatus.ON_SCENE),
        }


# Singleton
resource_pool = ResourcePool()
