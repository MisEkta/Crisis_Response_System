# Crisis Response Coordinator

An AI-powered crisis response system designed for efficient emergency management in urban environments like Delhi NCR. This web application enables real-time incident reporting, automated unit dispatching, and route optimization using agentic AI algorithms. Built with FastAPI backend and a responsive HTML/CSS/JS frontend featuring interactive maps.

## Features
- **Real-Time Incident Reporting**: User-friendly form to report emergencies with details like type, location (including pincode for Delhi NCR), coordinates, and description. Supports validation for accurate data entry.
- **Interactive Map Visualization**: Leaflet-based map for displaying incidents, available units, and optimized routes. Includes markers, popups, and real-time updates for dynamic tracking.
- **Automated Dispatching**: AI agents classify incidents, prioritize them, assign appropriate units, and compute optimal routes. Reduces manual intervention and speeds up response times.
- **Unit Monitoring**: Track unit status (available, dispatched, on-scene) and manage resources dynamically. Provides real-time updates on unit availability and assignments.
- **Dynamic Replanning**: Monitor ongoing responses and replan routes in real-time based on changing conditions, such as traffic or new incidents, ensuring adaptability.
- **Simulation Mode**: Add demo incidents for testing and demonstration purposes. Allows users to simulate scenarios without real data.
- **System Logs**: Centralized logging for all activities, decisions, and events. Useful for auditing, debugging, and performance analysis.
- **Health and Status Endpoints**: API endpoints for system health checks and status updates. Enables monitoring of backend services.

## Agents
The system employs modular AI agents, each specialized for specific tasks in the crisis response workflow. These agents operate asynchronously and communicate via an event queue for efficient, concurrent processing.

- **Dispatcher Agent**: Analyzes incoming incident reports to classify the type (e.g., medical, fire, police) and assign a priority level based on severity, location, and affected people. It ensures high-priority incidents are handled first.
- **Resource Agent**: Scans the resource pool to identify and assign the most suitable emergency units (e.g., ambulances for medical incidents, fire trucks for fires). It considers unit availability, type, and proximity to optimize assignments.
- **Routing Agent**: Calculates the optimal route from the assigned unit's current location to the incident site using a simulated city graph. It factors in road networks, traffic conditions, and distance to minimize response time.
- **Replanning Agent**: Continuously monitors dispatched units and ongoing incidents. If conditions change (e.g., a unit is delayed or a new incident arises), it recalculates routes or reassigns units to maintain efficiency.

## How It Works
### Workflow
1. **Incident Reporting**: Users report emergencies via the web interface, providing details such as incident type (e.g., fire, medical), location (name, pincode, lat/lng), affected people, and description.
2. **AI Processing**:
   - **Dispatcher Agent**: Classifies and prioritizes the incident based on type and severity.
   - **Resource Agent**: Identifies and assigns available emergency units (e.g., ambulances, fire trucks) from a resource pool.
   - **Routing Agent**: Computes the shortest or most efficient routes using a simulated city graph (NetworkX-based).
3. **Dispatch and Monitoring**: Units are dispatched, routes are visualized on the map, and status is updated in real-time.
4. **Replanning**: The Replanning Agent monitors progress and adjusts routes if needed (e.g., due to traffic or new incidents).
5. **Resolution**: Once on-scene, units resolve the incident, and logs are recorded for review.

The system uses an event-driven architecture with an async event queue for handling multiple incidents concurrently. The backend is built with FastAPI for RESTful APIs, and the frontend communicates via JavaScript API calls.

### Architecture
- **Backend (Python/FastAPI)**: Handles API requests, AI agent logic, and data management.
- **Frontend (HTML/CSS/JS)**: Provides the user interface with Leaflet for maps and real-time updates.
- **AI Agents**: Modular agents for specific tasks, ensuring scalability and modularity.
- **Simulation**: City graph for route simulation, resource pool for unit management.

## Project Structure
```
crisis-response/
├── backend/
│   ├── main.py                    # FastAPI app entrypoint
│   ├── requirements.txt
│   ├── agents/
│   │   ├── dispatcher_agent.py    # Classifies & prioritizes incidents
│   │   ├── resource_agent.py      # Finds & assigns responders
│   │   ├── routing_agent.py       # Computes optimal routes
│   │   └── replanning_agent.py    # Monitors & re-routes dynamically
│   ├── routers/
│   │   ├── incidents.py           # POST /incidents, GET /incidents
│   │   ├── dispatch.py            # POST /dispatch, GET /dispatch/{id}
│   │   └── status.py              # GET /status, GET /health
│   ├── models/
│   │   └── schemas.py             # Pydantic models
│   └── core/
│       ├── city_graph.py          # NetworkX road simulation
│       ├── resource_pool.py       # Emergency unit registry
│       └── event_queue.py         # Async event queue
└── frontend/
    ├── index.html                 # Main dashboard
    ├── css/
    │   └── style.css
    └── js/
        ├── api.js                 # API calls
        ├── map.js                 # Leaflet map rendering
        ├── dashboard.js           # UI logic
        └── simulation.js          # Demo simulation mode
```

## Setup
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
Open `frontend/index.html` in browser (or serve with `python -m http.server 3000`)
