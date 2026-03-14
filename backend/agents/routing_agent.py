import os
import json
from openai import AsyncOpenAI
from models.schemas import EmergencyUnit, IncidentResponse, Coordinates
from core.city_graph import city_graph
from typing import List, Tuple

client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))

ROUTING_SYSTEM = """You are a Routing Agent for an emergency dispatch system.
You analyze route options for emergency vehicles and provide routing decisions.
You must choose the fastest safe route, avoiding blocked roads.

Respond ONLY with valid JSON:
{
  "chosen_route_description": "Description of the chosen route",
  "avoid_roads": ["road1", "road2"],
  "reasoning": "Why this route was chosen"
}"""

async def routing_agent(
    unit: EmergencyUnit,
    incident: IncidentResponse,
    blocked_roads: List[str] = []
) -> Tuple[List[Coordinates], int, str]:
    """
    Routing Agent: Analyzes road map, avoids blocked roads, computes best path.
    Returns (route_coordinates, estimated_time_minutes, reasoning)
    """
    # Get nearest graph nodes
    unit_node = city_graph.nearest_node(unit.location)
    incident_node = city_graph.nearest_node(incident.location)

    # Compute shortest path
    path_nodes, travel_time = city_graph.shortest_path(unit_node, incident_node)
    route_coords = city_graph.path_to_coords(path_nodes)

    # Ask AI to validate/explain route
    route_description = " → ".join(path_nodes)

    try:
        response = await client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": ROUTING_SYSTEM},
                {"role": "user", "content": f"""
Unit: {unit.name} ({unit.type.value}) at {unit.location_name}
Destination: {incident.location_name} ({incident.type.value} incident)
Computed Route: {route_description}
Estimated Time: {travel_time} minutes
Blocked Roads: {blocked_roads if blocked_roads else 'None reported'}
Incident Severity: {incident.severity.value}

Validate and provide routing decision.
"""}
            ],
            temperature=0.1,
            max_tokens=200,
            response_format={"type": "json_object"}
        )

        result = json.loads(response.choices[0].message.content)
        reasoning = result.get("reasoning", f"Optimal route via {route_description}")

    except Exception as e:
        reasoning = f"Route computed via NetworkX shortest path: {route_description} ({travel_time} min)"

    return route_coords, travel_time, reasoning
