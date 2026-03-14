// Simulation Module — demo mode when backend is offline
const simulation = {
  running: false,
  tickCount: 0,

  DEMO_INCIDENTS: [
    { type: 'fire', description: 'Multi-story building fire, 3 floors involved, residents trapped', location_name: 'Market Square', location: { lat: 28.698, lng: 77.102 }, severity: 'critical', priority_score: 9.5, num_affected: 12 },
    { type: 'medical', description: 'Cardiac arrest, male ~60yrs, unresponsive', location_name: 'Residential North', location: { lat: 28.725, lng: 77.098 }, severity: 'high', priority_score: 8.2, num_affected: 1 },
    { type: 'accident', description: 'Multi-vehicle collision on main highway, 2 injured', location_name: 'Bridge Main', location: { lat: 28.700, lng: 77.080 }, severity: 'high', priority_score: 7.4, num_affected: 4 },
    { type: 'flood', description: 'Flash flooding, vehicles submerged, people stranded', location_name: 'Industrial Zone', location: { lat: 28.702, lng: 77.055 }, severity: 'critical', priority_score: 9.1, num_affected: 20 },
    { type: 'crime', description: 'Armed robbery in progress, suspect armed', location_name: 'Mall District', location: { lat: 28.693, lng: 77.097 }, severity: 'high', priority_score: 7.8, num_affected: 6 },
    { type: 'collapse', description: 'Partial building collapse, workers trapped under debris', location_name: 'University', location: { lat: 28.712, lng: 77.108 }, severity: 'critical', priority_score: 9.8, num_affected: 8 },
  ],

  DEMO_UNITS: [
    { id: 'AMB-01', type: 'ambulance', name: 'Ambulance Alpha',   status: 'available',   location: { lat: 28.710, lng: 77.090 }, location_name: 'Hospital A' },
    { id: 'AMB-02', type: 'ambulance', name: 'Ambulance Bravo',   status: 'available',   location: { lat: 28.690, lng: 77.115 }, location_name: 'Hospital B' },
    { id: 'AMB-03', type: 'ambulance', name: 'Ambulance Charlie', status: 'dispatched',  location: { lat: 28.700, lng: 77.100 }, location_name: 'Central Hub' },
    { id: 'FT-01',  type: 'fire_truck',name: 'Fire Engine 1',     status: 'available',   location: { lat: 28.715, lng: 77.110 }, location_name: 'Fire Dept 1' },
    { id: 'FT-02',  type: 'fire_truck',name: 'Fire Engine 2',     status: 'on_scene',    location: { lat: 28.685, lng: 77.085 }, location_name: 'Fire Dept 2' },
    { id: 'FT-03',  type: 'fire_truck',name: 'Fire Ladder 1',     status: 'available',   location: { lat: 28.715, lng: 77.110 }, location_name: 'Fire Dept 1' },
    { id: 'POL-01', type: 'police',    name: 'Police Alpha',      status: 'available',   location: { lat: 28.705, lng: 77.095 }, location_name: 'Police HQ' },
    { id: 'POL-02', type: 'police',    name: 'Police Bravo',      status: 'available',   location: { lat: 28.705, lng: 77.095 }, location_name: 'Police HQ' },
    { id: 'POL-03', type: 'police',    name: 'Police Charlie',    status: 'dispatched',  location: { lat: 28.720, lng: 77.100 }, location_name: 'Station North' },
    { id: 'RES-01', type: 'rescue',    name: 'Rescue Squad 1',    status: 'available',   location: { lat: 28.700, lng: 77.140 }, location_name: 'Station East' },
    { id: 'RES-02', type: 'rescue',    name: 'Rescue Squad 2',    status: 'on_scene',    location: { lat: 28.680, lng: 77.100 }, location_name: 'Station South' },
  ],

  DEMO_ROUTES: {
    fire: [
      { lat: 28.715, lng: 77.110 }, { lat: 28.710, lng: 77.108 },
      { lat: 28.705, lng: 77.105 }, { lat: 28.700, lng: 77.102 }, { lat: 28.698, lng: 77.102 }
    ],
    medical: [
      { lat: 28.710, lng: 77.090 }, { lat: 28.713, lng: 77.092 },
      { lat: 28.718, lng: 77.094 }, { lat: 28.725, lng: 77.098 }
    ],
    flood: [
      { lat: 28.700, lng: 77.140 }, { lat: 28.700, lng: 77.120 },
      { lat: 28.700, lng: 77.100 }, { lat: 28.702, lng: 77.080 }, { lat: 28.702, lng: 77.055 }
    ],
  },

  REASONING: {
    critical: "CRITICAL severity assigned: Multiple casualties reported, life-threatening conditions present. High-risk structural/medical emergency requires immediate multi-unit response. Priority score 9.5/10.",
    high: "HIGH severity: Significant risk to life detected. Single or multiple individuals at immediate risk. Standard emergency protocols activated. Priority score 7.8/10.",
    medium: "MEDIUM severity: Potential risk to property and safety. Controlled situation requiring timely response. Standard unit allocation applied.",
  },

  DISPATCH_REASONING: {
    fire: "Dispatcher Agent: Life-threatening structural fire detected.\nResource Agent: 2 fire trucks + 1 ambulance assigned — optimal for fire suppression with medical standby.\nRouting Agent: Fastest path via Fire Dept 1 → University → Park Central → Market Square, ETA 6 min.",
    medical: "Dispatcher Agent: Cardiac emergency — highest medical priority.\nResource Agent: Nearest ambulance (AMB-01, Hospital A) dispatched.\nRouting Agent: Direct route via Hospital A → Station North → Residential North, ETA 4 min.",
    flood: "Dispatcher Agent: Mass casualty flood event detected — CRITICAL.\nResource Agent: Rescue Squad + Ambulance deployed for water rescue operations.\nRouting Agent: Route avoiding flooded segments: Station East → Bridge East → Central → Industrial Zone.",
    collapse: "Dispatcher Agent: Structural collapse with trapped persons — CRITICAL.\nResource Agent: Heavy rescue + fire crew + medical standby assigned (3 units).\nRouting Agent: Multi-vehicle route coordination via Central Hub, ETA 5-7 min.",
    crime: "Dispatcher Agent: Active armed incident — HIGH priority.\nResource Agent: 2 police units dispatched, ambulance on standby.\nRouting Agent: Police HQ → Market Square → Mall District, ETA 3 min.",
    accident: "Dispatcher Agent: Multi-vehicle collision, injuries confirmed.\nResource Agent: Ambulance + police unit assigned for medical and traffic control.\nRouting Agent: Bridge route optimized, ETA 5 min.",
  },

  idCounter: 1,
  demoIncidents: {},

  startDemo() {
    if (this.running) return;
    this.running = true;
    log('warning', 'DEMO MODE — using simulated data');

    // Seed initial incidents
    this.DEMO_INCIDENTS.slice(0, 3).forEach((inc, i) => {
      setTimeout(() => this.addDemoIncident(inc), i * 600);
    });

    // Update units display
    dashboard.updateUnits(this.DEMO_UNITS);
    dashboard.updateTopStats({ active_incidents: 3 });

    // Override API methods for demo
    this.patchApiForDemo();
  },

  patchApiForDemo() {
    const self = this;

    api.getIncidents = async () => Object.values(self.demoIncidents);
    api.getUnits = async () => self.DEMO_UNITS;
    api.getStatus = async () => ({
      total_incidents: Object.keys(self.demoIncidents).length,
      active_incidents: Object.values(self.demoIncidents).filter(i => i.status !== 'resolved').length,
      resolved_incidents: Object.values(self.demoIncidents).filter(i => i.status === 'resolved').length,
      available_units: self.DEMO_UNITS.filter(u => u.status === 'available').length,
      dispatched_units: self.DEMO_UNITS.filter(u => u.status !== 'available').length,
      queue_size: 0,
    });

    api.createIncident = async (data) => {
      const id = `INC-DEMO${String(self.idCounter++).padStart(3,'0')}`;
      const severity = self.classifyLocally(data);
      const score = { critical: 9.2, high: 7.5, medium: 5.0, low: 2.5 }[severity];
      const inc = {
        id, ...data,
        severity, priority_score: score,
        status: 'pending',
        assigned_units: [],
        route: null,
        ai_reasoning: self.REASONING[severity] || self.REASONING.high,
        estimated_response_time: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      self.demoIncidents[id] = inc;
      return inc;
    };

    api.dispatchIncident = async (id) => {
      const inc = self.demoIncidents[id];
      if (!inc) throw new Error('Incident not found');
      inc.status = 'dispatched';
      inc.estimated_response_time = Math.floor(Math.random() * 5) + 3;
      inc.ai_reasoning = self.DISPATCH_REASONING[inc.type] || self.DISPATCH_REASONING.medical;

      // Pick units
      const unitMap = { fire:['FT-01','AMB-01'], medical:['AMB-01'], accident:['AMB-02','POL-01'], flood:['RES-01','AMB-03'], collapse:['RES-01','FT-03','AMB-02'], crime:['POL-01','POL-02'] };
      inc.assigned_units = unitMap[inc.type] || ['AMB-01'];

      // Draw route
      const route = self.DEMO_ROUTES[inc.type] || self.DEMO_ROUTES.medical;
      inc.route = route;

      // Auto-progress to en_route after 2s
      setTimeout(() => {
        if (self.demoIncidents[id]) {
          self.demoIncidents[id].status = 'en_route';
          dashboard.loadData();
        }
      }, 2000);

      return {
        incident_id: id,
        assigned_units: inc.assigned_units.map(uid => self.DEMO_UNITS.find(u => u.id === uid) || { id: uid, type: 'ambulance', name: uid }),
        routes: [route],
        estimated_response_times: [inc.estimated_response_time],
        ai_reasoning: inc.ai_reasoning,
        dispatcher_decision: 'Severity classified by AI dispatcher agent.',
        resource_decision: 'Best available units selected based on incident type.',
        routing_decision: 'Optimal path computed by NetworkX, avoiding blocked segments.',
      };
    };

    api.resolveIncident = async (id) => {
      if (self.demoIncidents[id]) self.demoIncidents[id].status = 'resolved';
      return { message: 'resolved' };
    };

    api.triggerReplan = async (data) => {
      return {
        action: 'reroute',
        priority_adjustments: {},
        reasoning: 'Replanning Agent: Road blockage detected. Alternative routes computed for 2 active units. Priority queue re-sorted by severity × proximity score.',
        incidents_affected: 1,
      };
    };
  },

  addDemoIncident(template) {
    const id = `INC-DEMO${String(this.idCounter++).padStart(3,'0')}`;
    const inc = {
      id,
      ...template,
      status: 'pending',
      assigned_units: [],
      route: null,
      ai_reasoning: this.REASONING[template.severity] || this.REASONING.high,
      estimated_response_time: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.demoIncidents[id] = inc;
    dashboard.loadData();
    log('warning', `DEMO: New ${inc.type.toUpperCase()} incident @ ${inc.location_name}`);
  },

  classifyLocally(data) {
    const desc = (data.description || '').toLowerCase();
    const type = data.type || '';
    if (['collapse', 'fire', 'flood'].includes(type) || desc.includes('trapped') || desc.includes('critical')) return 'critical';
    if (['medical', 'accident', 'crime'].includes(type) || desc.includes('injury')) return 'high';
    return 'medium';
  }
};
