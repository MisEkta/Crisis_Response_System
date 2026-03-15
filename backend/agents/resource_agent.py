import os
import json
from openai import AsyncOpenAI
from models.schemas import IncidentResponse, EmergencyUnit
from core.resource_pool import resource_pool
from typing import List, Tuple

client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))

RESOURCE_SYSTEM = """You are a Resource Allocation Agent for an emergency dispatch system.
Your job is to decide WHICH units to send AND HOW MANY, based on the full emergency context.

Decision factors — read all of them carefully:
- num_affected: scale your response to the number of people in danger
  * 1-2 people  → typically 1 unit unless severity is critical
  * 3-5 people  → 2 units of appropriate type
  * 6-10 people → 2-3 units, mixed types if needed
  * 10+ people  → 3+ units, prioritise coverage over specialisation
- severity: critical always gets at least 2 units regardless of num_affected
- incident type: match unit types (fire→fire_truck+ambulance, medical→ambulance, flood/collapse→rescue+ambulance, crime→police+ambulance, accident→ambulance+police)
- description keywords: "trapped", "unconscious", "spreading", "multiple casualties", "explosion" → escalate unit count
- If a required unit type is unavailable, substitute with the nearest available unit and note it

Respond ONLY with valid JSON:
{
  "selected_unit_ids": ["AMB-01", "FT-01"],
  "reasoning": "Concise explanation referencing num_affected, severity, and description"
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
- People Affected: {getattr(incident, 'num_affected', 1) or 1}
- Location: {incident.location_name}
- Description: {incident.description}

Available Emergency Units:
{json.dumps(units_info, indent=2)}

Based on the number of people affected, severity, and description — decide how many units are needed and which ones to assign.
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
        # Fallback: rule-based scaling on num_affected + severity
        num = getattr(incident, 'num_affected', 1) or 1
        sev = incident.severity.value
        if sev == 'critical' or num >= 10:
            count = min(3, len(candidate_units))
        elif sev == 'high' or num >= 5:
            count = min(2, len(candidate_units))
        else:
            count = 1
        fallback = [u.id for u in candidate_units[:count]]
        return fallback, f"Fallback allocation: {count} unit(s) based on severity={sev}, num_affected={num} (AI error: {str(e)[:50]})"