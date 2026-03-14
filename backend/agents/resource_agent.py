import os
import json
from openai import AsyncOpenAI
from models.schemas import IncidentResponse, EmergencyUnit
from core.resource_pool import resource_pool
from typing import List, Tuple

client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))

RESOURCE_SYSTEM = """You are a Resource Allocation Agent for an emergency dispatch system.
Given an incident and available emergency units, decide which units to assign.

Rules:
- ALWAYS assign at least one unit if available
- Match unit types to incident type (fire needs fire trucks, medical needs ambulances)
- Consider unit proximity (lower index = closer in this simulation)
- For CRITICAL incidents, assign 2+ units if available
- If a required unit type is unavailable, note it in reasoning

Respond ONLY with valid JSON:
{
  "selected_unit_ids": ["AMB-01", "FT-01"],
  "reasoning": "Why these units were selected"
}"""

async def resource_agent(
    incident: IncidentResponse,
    candidate_units: List[EmergencyUnit]
) -> Tuple[List[str], str]:
    """
    Resource Allocation Agent: Finds responders, checks availability, selects best units.
    Returns (selected_unit_ids, reasoning)
    """
    if not candidate_units:
        return [], "No available units of required type. Alerting all available units."

    units_info = [
        {
            "id": u.id,
            "type": u.type.value,
            "name": u.name,
            "location": u.location_name,
            "status": u.status.value
        }
        for u in candidate_units
    ]

    user_message = f"""
Incident Details:
- ID: {incident.id}
- Type: {incident.type.value}
- Severity: {incident.severity.value}
- Priority Score: {incident.priority_score}
- Location: {incident.location_name}
- Description: {incident.description}

Available Emergency Units:
{json.dumps(units_info, indent=2)}

Select the optimal units to dispatch for this incident.
"""
    try:
        response = await client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": RESOURCE_SYSTEM},
                {"role": "user", "content": user_message}
            ],
            temperature=0.2,
            max_tokens=300,
            response_format={"type": "json_object"}
        )

        result = json.loads(response.choices[0].message.content)
        selected_ids = result.get("selected_unit_ids", [])
        reasoning = result.get("reasoning", "Units selected based on availability.")

        # Validate IDs exist in candidate list
        valid_ids = {u.id for u in candidate_units}
        selected_ids = [uid for uid in selected_ids if uid in valid_ids]

        if not selected_ids and candidate_units:
            selected_ids = [candidate_units[0].id]

        return selected_ids, reasoning

    except Exception as e:
        # Fallback: pick first available unit
        fallback = [candidate_units[0].id] if candidate_units else []
        return fallback, f"Fallback assignment (AI error: {str(e)[:50]})"
