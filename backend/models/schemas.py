from pydantic import BaseModel, Field
from typing import Optional, List, Literal
from datetime import datetime
from enum import Enum


class IncidentType(str, Enum):
    FIRE = "fire"
    MEDICAL = "medical"
    ACCIDENT = "accident"
    FLOOD = "flood"
    COLLAPSE = "collapse"
    CRIME = "crime"


class SeverityLevel(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class IncidentStatus(str, Enum):
    PENDING = "pending"
    DISPATCHED = "dispatched"
    EN_ROUTE = "en_route"
    ON_SCENE = "on_scene"
    RESOLVED = "resolved"


class UnitType(str, Enum):
    AMBULANCE = "ambulance"
    FIRE_TRUCK = "fire_truck"
    POLICE = "police"
    RESCUE = "rescue"


class UnitStatus(str, Enum):
    AVAILABLE = "available"
    DISPATCHED = "dispatched"
    ON_SCENE = "on_scene"
    RETURNING = "returning"


class Coordinates(BaseModel):
    lat: float
    lng: float


class IncidentRequest(BaseModel):
    type: IncidentType
    description: str
    location: Coordinates
    location_name: str
    pincode: Optional[str] = None
    reporter_contact: Optional[str] = None
    num_affected: Optional[int] = 1


class IncidentResponse(BaseModel):
    id: str
    type: IncidentType
    description: str
    location: Coordinates
    location_name: str
    pincode: Optional[str] = None
    severity: SeverityLevel
    priority_score: float
    status: IncidentStatus
    assigned_units: List[str] = []
    route: Optional[List[Coordinates]] = None
    ai_reasoning: str
    estimated_response_time: Optional[int] = None  # minutes
    created_at: datetime
    updated_at: datetime


class EmergencyUnit(BaseModel):
    id: str
    type: UnitType
    name: str
    status: UnitStatus
    location: Coordinates
    location_name: str
    crew_size: int = 2


class DispatchResult(BaseModel):
    incident_id: str
    assigned_units: List[EmergencyUnit]
    routes: List[List[Coordinates]]
    estimated_response_times: List[int]
    ai_reasoning: str
    dispatcher_decision: str
    resource_decision: str
    routing_decision: str


class ReplanRequest(BaseModel):
    incident_id: str
    reason: str  # e.g. "road_blocked", "new_incident", "unit_unavailable"
    blocked_coordinates: Optional[Coordinates] = None


class SystemStatus(BaseModel):
    total_incidents: int
    active_incidents: int
    resolved_incidents: int
    available_units: int
    dispatched_units: int
    queue_size: int
