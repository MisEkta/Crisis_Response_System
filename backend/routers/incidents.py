from fastapi import APIRouter, HTTPException
from models.schemas import IncidentRequest, IncidentResponse, IncidentStatus
from core.event_queue import event_queue
from agents.dispatcher_agent import dispatcher_agent
from datetime import datetime

router = APIRouter(prefix="/incidents", tags=["incidents"])


@router.post("/", response_model=IncidentResponse)
async def create_incident(incident_req: IncidentRequest):
    """
    Ingest a new emergency incident.
    The Dispatcher Agent analyzes and classifies it immediately.
    """
    # Step 1: Dispatcher Agent classifies incident
    severity, priority_score, ai_reasoning = await dispatcher_agent(incident_req)

    # Step 2: Create incident record
    incident_id = event_queue.generate_id()
    now = datetime.utcnow()

    incident = IncidentResponse(
        id=incident_id,
        type=incident_req.type,
        description=incident_req.description,
        location=incident_req.location,
        location_name=incident_req.location_name,
        pincode=incident_req.pincode,
        severity=severity,
        priority_score=priority_score,
        status=IncidentStatus.PENDING,
        assigned_units=[],
        route=None,
        ai_reasoning=ai_reasoning,
        estimated_response_time=None,
        created_at=now,
        updated_at=now
    )

    # Step 3: Add to queue
    await event_queue.enqueue(incident)

    return incident


@router.get("/", response_model=list[IncidentResponse])
async def list_incidents(active_only: bool = False):
    """List all incidents, optionally filtered to active only."""
    if active_only:
        return event_queue.get_active_incidents()
    return event_queue.get_all_incidents()


@router.get("/{incident_id}", response_model=IncidentResponse)
async def get_incident(incident_id: str):
    """Get a specific incident by ID."""
    incident = event_queue.get_incident(incident_id)
    if not incident:
        raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")
    return incident


@router.patch("/{incident_id}/resolve")
async def resolve_incident(incident_id: str):
    """Mark an incident as resolved and free assigned units."""
    from core.resource_pool import resource_pool
    incident = event_queue.get_incident(incident_id)
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    # Release assigned units
    for unit_id in incident.assigned_units:
        resource_pool.release_unit(unit_id)

    event_queue.update_incident(incident_id, status=IncidentStatus.RESOLVED)
    return {"message": f"Incident {incident_id} resolved", "freed_units": incident.assigned_units}
