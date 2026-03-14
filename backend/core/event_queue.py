import asyncio
from typing import Dict, List
from models.schemas import IncidentResponse, IncidentStatus
from datetime import datetime
import uuid

class EventQueue:
    def __init__(self):
        self._queue: asyncio.Queue = asyncio.Queue()
        self._incidents: Dict[str, IncidentResponse] = {}

    def generate_id(self) -> str:
        return f"INC-{str(uuid.uuid4())[:8].upper()}"

    async def enqueue(self, incident: IncidentResponse):
        self._incidents[incident.id] = incident
        await self._queue.put(incident.id)

    def add_incident(self, incident: IncidentResponse):
        """Synchronous add (for startup/test data)."""
        self._incidents[incident.id] = incident

    def get_incident(self, incident_id: str) -> IncidentResponse | None:
        return self._incidents.get(incident_id)

    def update_incident(self, incident_id: str, **kwargs):
        if incident_id in self._incidents:
            incident = self._incidents[incident_id]
            for k, v in kwargs.items():
                setattr(incident, k, v)
            incident.updated_at = datetime.utcnow()

    def get_all_incidents(self) -> List[IncidentResponse]:
        return list(self._incidents.values())

    def get_active_incidents(self) -> List[IncidentResponse]:
        return [i for i in self._incidents.values()
                if i.status not in (IncidentStatus.RESOLVED,)]

    def size(self) -> int:
        return self._queue.qsize()

    def stats(self) -> Dict:
        all_i = list(self._incidents.values())
        return {
            "total": len(all_i),
            "pending": sum(1 for i in all_i if i.status == IncidentStatus.PENDING),
            "active": sum(1 for i in all_i if i.status in (
                IncidentStatus.DISPATCHED, IncidentStatus.EN_ROUTE, IncidentStatus.ON_SCENE)),
            "resolved": sum(1 for i in all_i if i.status == IncidentStatus.RESOLVED),
            "queue_size": self._queue.qsize(),
        }


# Singleton
event_queue = EventQueue()
