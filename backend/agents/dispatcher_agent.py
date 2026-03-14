import os
import json
from openai import AsyncOpenAI
from models.schemas import IncidentRequest, SeverityLevel
from typing import Tuple

client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))

DISPATCHER_SYSTEM = """You are an AI Dispatcher Agent for a Crisis Response Coordination System.
Your job is to analyze incoming emergency incident reports and:
1. Classify the severity (low/medium/high/critical)
2. Assign a priority score (0.0 to 10.0, where 10 is most critical)
3. Provide clear reasoning for your decision

Consider factors like:
- Incident type (fire > medical > accident > others)
- Number of people affected
- Description keywords (trapped, unconscious, spreading, multiple casualties)
- Location type (hospital, school, residential)

Respond ONLY with a valid JSON object in this exact format:
{
  "severity": "critical|high|medium|low",
  "priority_score": 8.5,
  "reasoning": "Brief explanation of classification decision"
}"""

async def dispatcher_agent(incident: IncidentRequest) -> Tuple[SeverityLevel, float, str]:
    """
    Dispatcher Agent: Understands report, classifies incident, assigns severity.
    Returns (severity, priority_score, reasoning)
    """
    user_message = f"""
Incoming Emergency Report:
- Type: {incident.type.value}
- Location: {incident.location_name} (lat: {incident.location.lat}, lng: {incident.location.lng})
- Description: {incident.description}
- Number Affected: {incident.num_affected or 'Unknown'}
- Reporter Contact: {'Provided' if incident.reporter_contact else 'Not provided'}

Analyze this incident and provide classification.
"""
    try:
        response = await client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": DISPATCHER_SYSTEM},
                {"role": "user", "content": user_message}
            ],
            temperature=0.2,
            max_tokens=300,
            response_format={"type": "json_object"}
        )

        result = json.loads(response.choices[0].message.content)
        severity = SeverityLevel(result.get("severity", "medium"))
        priority_score = float(result.get("priority_score", 5.0))
        reasoning = result.get("reasoning", "Standard classification applied.")
        return severity, priority_score, reasoning

    except Exception as e:
        # Fallback classification if AI fails
        fallback_severity = _fallback_classify(incident)
        return fallback_severity, _severity_to_score(fallback_severity), f"Fallback classification (AI error: {str(e)[:50]})"


def _fallback_classify(incident: IncidentRequest) -> SeverityLevel:
    """Rule-based fallback when AI is unavailable."""
    critical_keywords = ["fire", "collapse", "multiple", "trapped", "unconscious", "critical"]
    high_keywords = ["accident", "injury", "flood", "medical"]
    desc = incident.description.lower()
    
    if any(k in desc for k in critical_keywords) or (incident.num_affected and incident.num_affected > 5):
        return SeverityLevel.CRITICAL
    elif any(k in desc for k in high_keywords) or incident.type.value in ["fire", "collapse"]:
        return SeverityLevel.HIGH
    elif incident.num_affected and incident.num_affected > 2:
        return SeverityLevel.MEDIUM
    return SeverityLevel.LOW


def _severity_to_score(severity: SeverityLevel) -> float:
    return {"critical": 9.0, "high": 7.0, "medium": 5.0, "low": 3.0}[severity.value]
