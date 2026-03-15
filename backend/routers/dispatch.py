from fastapi import APIRouter, HTTPException
from models.schemas import DispatchResult, ReplanRequest, IncidentStatus
from core.event_queue import event_queue
from core.resource_pool import resource_pool
from agents.resource_agent import resource_agent
from agents.routing_agent import routing_agent
from agents.replanning_agent import replanning_agent

router = APIRouter(prefix="/dispatch", tags=["dispatch"])


# NOTE: /replan MUST be declared before /{incident_id} — otherwise FastAPI
# treats the literal string "replan" as an incident_id and returns 404.
@router.post("/replan", response_model=dict)
async def trigger_replan(replan_req: ReplanRequest):
    """
    Replanning Agent: Re-evaluate dispatches when conditions change.
    E.g., road blocked, new high-priority incident, unit unavailable.
    """
    active_incidents = event_queue.get_active_incidents()

    action, priority_adjustments, reasoning = await replanning_agent(
        replan_req, active_incidents
    )

    # Apply priority adjustments
    for incident_id, new_priority in priority_adjustments.items():
        event_queue.update_incident(incident_id, priority_score=new_priority)

    return {
        "action": action,
        "priority_adjustments": priority_adjustments,
        "reasoning": reasoning,
        "incidents_affected": len(priority_adjustments)
    }


@router.post("/{incident_id}", response_model=DispatchResult)
async def dispatch_incident(incident_id: str):
    """
    Full dispatch pipeline: Resource Agent -> Routing Agent -> Dispatch Command.
    Runs all agents in sequence for a given incident.
    """
    incident = event_queue.get_incident(incident_id)
    if not incident:
        raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")

    if incident.status not in (IncidentStatus.PENDING,):
        raise HTTPException(status_code=400, detail=f"Incident already {incident.status.value}")

    # Step 1: Resource Agent — find and assign units
    candidate_units = resource_pool.get_units_for_incident(incident.type.value)
    if not candidate_units:
        # Try any available unit as fallback
        candidate_units = resource_pool.get_available()

    selected_unit_ids, resource_reasoning = await resource_agent(incident, candidate_units)

    if not selected_unit_ids:
        raise HTTPException(status_code=503, detail="No available units for dispatch")

    # Mark units as dispatched
    confirmed_units = []
    for uid in selected_unit_ids:
        if resource_pool.assign_unit(uid):
            confirmed_units.append(resource_pool.get_unit(uid))

    if not confirmed_units:
        raise HTTPException(status_code=503, detail="Failed to assign units")

    # Step 2: Routing Agent — compute path for each unit
    routes = []
    route_coords_list = []
    eta_list = []
    routing_reasoning = ""

    for unit in confirmed_units:
        route_coords, eta, r_reason = await routing_agent(unit, incident)
        routes.append(route_coords)
        route_coords_list.extend(route_coords)
        eta_list.append(eta)
        routing_reasoning = r_reason

    min_eta = min(eta_list) if eta_list else 0

    # Step 3: Update incident record
    event_queue.update_incident(
        incident_id,
        status=IncidentStatus.DISPATCHED,
        assigned_units=[u.id for u in confirmed_units],
        route=route_coords_list,
        estimated_response_time=min_eta
    )

    # Build dispatch reasoning summary
    dispatcher_decision = incident.ai_reasoning
    dispatch_summary = (
        f"Dispatching {len(confirmed_units)} unit(s): "
        f"{', '.join(u.name for u in confirmed_units)}. "
        f"ETA: {min_eta} minutes."
    )

    return DispatchResult(
        incident_id=incident_id,
        assigned_units=confirmed_units,
        routes=routes,
        estimated_response_times=eta_list,
        ai_reasoning=dispatch_summary,
        dispatcher_decision=dispatcher_decision,
        resource_decision=resource_reasoning,
        routing_decision=routing_reasoning
    )


@router.get("/units", response_model=list)
async def get_all_units():
    """Get all emergency units and their status."""
    units = resource_pool.get_all()
    return [u.model_dump() for u in units]