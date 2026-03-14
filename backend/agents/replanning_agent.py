import os
import json
from openai import AsyncOpenAI
from models.schemas import IncidentResponse, ReplanRequest, Coordinates
from core.city_graph import city_graph
from typing import List, Tuple, Dict

client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))

REPLAN_SYSTEM = """You are a Replanning Agent for an emergency dispatch system.
When conditions change (road blocked, new incident, unit unavailable), you re-evaluate
active dispatches and reprioritize.

Respond ONLY with valid JSON:
{
  "action": "reroute|reassign|reprioritize|hold",
  "affected_incident_ids": ["INC-001"],
  "new_priority_adjustments": {"INC-001": 9.5},
  "reasoning": "Explanation of replanning decision"
}"""

async def replanning_agent(
    replan_request: ReplanRequest,
    active_incidents: List[IncidentResponse]
) -> Tuple[str, Dict, str]:
    """
    Replanning Agent: Detects new events, re-routes vehicles, reprioritizes incidents.
    Returns (action, priority_adjustments, reasoning)
    """
    # Block the road in city graph if provided
    if replan_request.blocked_coordinates:
        blocked_node = city_graph.nearest_node(replan_request.blocked_coordinates)
        # Find edges connected to blocked node and block them
        blocked = []
        for neighbor in list(city_graph.G.neighbors(blocked_node)):
            city_graph.block_road(blocked_node, neighbor)
            blocked.append(f"{blocked_node} <-> {neighbor}")

    incidents_summary = [
        {
            "id": i.id,
            "type": i.type.value,
            "severity": i.severity.value,
            "priority": i.priority_score,
            "status": i.status.value,
            "location": i.location_name
        }
        for i in active_incidents
    ]

    try:
        response = await client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": REPLAN_SYSTEM},
                {"role": "user", "content": f"""
Replanning Trigger:
- Incident ID: {replan_request.incident_id}
- Reason: {replan_request.reason}
- Blocked Location: {replan_request.blocked_coordinates.model_dump() if replan_request.blocked_coordinates else 'N/A'}

Active Incidents:
{json.dumps(incidents_summary, indent=2)}

Determine replanning actions needed.
"""}
            ],
            temperature=0.2,
            max_tokens=400,
            response_format={"type": "json_object"}
        )

        result = json.loads(response.choices[0].message.content)
        action = result.get("action", "reroute")
        adjustments = result.get("new_priority_adjustments", {})
        reasoning = result.get("reasoning", "Replanning triggered by new conditions.")
        return action, adjustments, reasoning

    except Exception as e:
        return "reroute", {}, f"Fallback replan (AI error: {str(e)[:50]})"
