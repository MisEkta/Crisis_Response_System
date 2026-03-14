from fastapi import APIRouter
from models.schemas import SystemStatus
from core.event_queue import event_queue
from core.resource_pool import resource_pool
from core.city_graph import city_graph, CITY_NODES

router = APIRouter(prefix="/status", tags=["status"])


@router.get("/", response_model=SystemStatus)
async def get_system_status():
    """Get overall system status snapshot."""
    incident_stats = event_queue.stats()
    unit_stats = resource_pool.stats()

    return SystemStatus(
        total_incidents=incident_stats["total"],
        active_incidents=incident_stats["active"],
        resolved_incidents=incident_stats["resolved"],
        available_units=unit_stats["available"],
        dispatched_units=unit_stats["dispatched"],
        queue_size=incident_stats["queue_size"]
    )


@router.get("/health")
async def health_check():
    """Health check endpoint — confirms system is operational."""
    return {
        "status": "operational",
        "agents": ["dispatcher", "resource", "routing", "replanning"],
        "services": {
            "api": "healthy",
            "city_graph": f"{len(city_graph.G.nodes)} nodes, {len(city_graph.G.edges)} edges",
            "resource_pool": resource_pool.stats(),
            "event_queue": event_queue.stats()
        }
    }


@router.get("/map-nodes")
async def get_map_nodes():
    """Get all city graph nodes for map rendering."""
    nodes = []
    for node_id, (lat, lng) in CITY_NODES.items():
        nodes.append({"id": node_id, "lat": lat, "lng": lng, "name": node_id.replace("_", " ").title()})
    return nodes


@router.post("/reset")
async def reset_system():
    """Reset all units to available (for testing)."""
    from core.resource_pool import resource_pool, _INITIAL_UNITS
    import copy
    resource_pool.units = {u.id: copy.deepcopy(u) for u in _INITIAL_UNITS}
    resource_pool.units  # reinit
    # Clear blocked roads
    city_graph.blocked_edges.clear()
    return {"message": "System reset complete"}
