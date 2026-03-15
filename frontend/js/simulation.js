// Simulation Module — demo mode when backend is offline
const simulation = {
  running: false,
  tickCount: 0,

  DEMO_INCIDENTS: [
    // CRITICAL — dispatched first regardless of report order
    { type: 'collapse', description: 'Partial building collapse, workers trapped under debris, gas leak suspected', location_name: 'University', location: { lat: 28.712, lng: 77.108 }, severity: 'critical', priority_score: 9.8, num_affected: 8 },
    { type: 'flood',    description: 'Flash flooding, vehicles submerged, 20+ people stranded on rooftops', location_name: 'Industrial Zone', location: { lat: 28.702, lng: 77.055 }, severity: 'critical', priority_score: 9.1, num_affected: 20 },
    { type: 'fire',     description: 'Multi-story building fire, 3 floors involved, residents trapped on upper floors', location_name: 'Market Square', location: { lat: 28.698, lng: 77.102 }, severity: 'critical', priority_score: 9.5, num_affected: 12 },
    { type: 'medical',  description: 'Mass casualty event — bus crash, 7 passengers with serious injuries', location_name: 'Airport', location: { lat: 28.730, lng: 77.130 }, severity: 'critical', priority_score: 9.3, num_affected: 7 },
    { type: 'collapse', description: 'Bridge structural failure, 3 cars fallen, multiple people in water', location_name: 'Bridge East', location: { lat: 28.700, lng: 77.120 }, severity: 'critical', priority_score: 9.6, num_affected: 10 },
    // HIGH
    { type: 'medical',  description: 'Cardiac arrest, male ~60yrs, unresponsive, no pulse', location_name: 'Residential North', location: { lat: 28.725, lng: 77.098 }, severity: 'high', priority_score: 8.2, num_affected: 1 },
    { type: 'crime',    description: 'Armed robbery in progress at bank, suspect armed, hostages reported', location_name: 'Mall District', location: { lat: 28.693, lng: 77.097 }, severity: 'high', priority_score: 7.8, num_affected: 6 },
    { type: 'accident', description: 'Multi-vehicle collision on main highway, 2 critically injured, road blocked', location_name: 'Bridge Main', location: { lat: 28.700, lng: 77.080 }, severity: 'high', priority_score: 7.4, num_affected: 4 },
    { type: 'fire',     description: 'Kitchen fire spreading to adjacent flats, elderly residents unable to evacuate', location_name: 'Residential South', location: { lat: 28.675, lng: 77.103 }, severity: 'high', priority_score: 8.0, num_affected: 5 },
    { type: 'medical',  description: 'Severe allergic reaction, patient losing consciousness, epi-pen unavailable', location_name: 'Central Hub', location: { lat: 28.700, lng: 77.100 }, severity: 'high', priority_score: 7.9, num_affected: 1 },
    { type: 'crime',    description: 'Active shooter reported near university campus, students sheltering in place', location_name: 'Park Central', location: { lat: 28.705, lng: 77.100 }, severity: 'high', priority_score: 8.5, num_affected: 30 },
    // MEDIUM
    { type: 'accident', description: 'Minor fender bender, one person with whiplash, road partially blocked', location_name: 'Police HQ', location: { lat: 28.705, lng: 77.095 }, severity: 'medium', priority_score: 5.2, num_affected: 2 },
    { type: 'medical',  description: 'Elderly person fallen, possible hip fracture, conscious and stable', location_name: 'Hospital B', location: { lat: 28.690, lng: 77.115 }, severity: 'medium', priority_score: 5.8, num_affected: 1 },
    { type: 'flood',    description: 'Waterlogging in underpass, 2 bikes and a car stalled, no injuries', location_name: 'Station West', location: { lat: 28.700, lng: 77.060 }, severity: 'medium', priority_score: 4.9, num_affected: 3 },
    { type: 'crime',    description: 'Vandalism and minor scuffle outside mall, situation contained', location_name: 'Station South', location: { lat: 28.680, lng: 77.100 }, severity: 'medium', priority_score: 4.5, num_affected: 2 },
  ],

  DEMO_UNITS: [
    { id: 'AMB-01', type: 'ambulance', name: 'Ambulance Alpha',    status: 'available', location: { lat: 28.710, lng: 77.090 }, location_name: 'Hospital A' },
    { id: 'AMB-02', type: 'ambulance', name: 'Ambulance Bravo',    status: 'available', location: { lat: 28.690, lng: 77.115 }, location_name: 'Hospital B' },
    { id: 'AMB-03', type: 'ambulance', name: 'Ambulance Charlie',  status: 'available', location: { lat: 28.700, lng: 77.100 }, location_name: 'Central Hub' },
    { id: 'FT-01',  type: 'fire_truck',name: 'Fire Engine 1',      status: 'available', location: { lat: 28.715, lng: 77.110 }, location_name: 'Fire Dept 1' },
    { id: 'FT-02',  type: 'fire_truck',name: 'Fire Engine 2',      status: 'available', location: { lat: 28.685, lng: 77.085 }, location_name: 'Fire Dept 2' },
    { id: 'FT-03',  type: 'fire_truck',name: 'Fire Ladder 1',      status: 'available', location: { lat: 28.715, lng: 77.110 }, location_name: 'Fire Dept 1' },
    { id: 'POL-01', type: 'police',    name: 'Police Alpha',       status: 'available', location: { lat: 28.705, lng: 77.095 }, location_name: 'Police HQ' },
    { id: 'POL-02', type: 'police',    name: 'Police Bravo',       status: 'available', location: { lat: 28.705, lng: 77.095 }, location_name: 'Police HQ' },
    { id: 'POL-03', type: 'police',    name: 'Police Charlie',     status: 'available', location: { lat: 28.720, lng: 77.100 }, location_name: 'Station North' },
    { id: 'RES-01', type: 'rescue',    name: 'Rescue Squad 1',     status: 'available', location: { lat: 28.700, lng: 77.140 }, location_name: 'Station East' },
    { id: 'RES-02', type: 'rescue',    name: 'Rescue Squad 2',     status: 'available', location: { lat: 28.680, lng: 77.100 }, location_name: 'Station South' },
  ],

  // Track which units are in use during demo dispatch
  _usedUnits: new Set(),

  DEMO_ROUTES: {
    fire:     [ { lat: 28.715, lng: 77.110 }, { lat: 28.710, lng: 77.108 }, { lat: 28.705, lng: 77.105 }, { lat: 28.700, lng: 77.102 }, { lat: 28.698, lng: 77.102 } ],
    medical:  [ { lat: 28.710, lng: 77.090 }, { lat: 28.713, lng: 77.092 }, { lat: 28.718, lng: 77.094 }, { lat: 28.725, lng: 77.098 } ],
    flood:    [ { lat: 28.700, lng: 77.140 }, { lat: 28.700, lng: 77.120 }, { lat: 28.700, lng: 77.100 }, { lat: 28.702, lng: 77.080 }, { lat: 28.702, lng: 77.055 } ],
    accident: [ { lat: 28.705, lng: 77.095 }, { lat: 28.703, lng: 77.090 }, { lat: 28.701, lng: 77.085 }, { lat: 28.700, lng: 77.080 } ],
    collapse: [ { lat: 28.710, lng: 77.090 }, { lat: 28.711, lng: 77.095 }, { lat: 28.712, lng: 77.100 }, { lat: 28.712, lng: 77.108 } ],
    crime:    [ { lat: 28.705, lng: 77.095 }, { lat: 28.700, lng: 77.096 }, { lat: 28.695, lng: 77.097 }, { lat: 28.693, lng: 77.097 } ],
  },

  REASONING: {
    critical: "CRITICAL severity assigned: Multiple casualties reported, life-threatening conditions present. High-risk structural/medical emergency requires immediate multi-unit response. Priority score 9.5/10.",
    high:     "HIGH severity: Significant risk to life detected. Single or multiple individuals at immediate risk. Standard emergency protocols activated. Priority score 7.8/10.",
    medium:   "MEDIUM severity: Potential risk to property and safety. Controlled situation requiring timely response. Standard unit allocation applied. Priority score 5.0/10.",
    low:      "LOW severity: Minor incident, no immediate life risk. Single unit sufficient. Priority score 2.5/10.",
  },

  DISPATCH_REASONING: {
    fire:     "Dispatcher Agent: Life-threatening structural fire detected.\nResource Agent: 2 fire trucks + 1 ambulance assigned — optimal for fire suppression with medical standby.\nRouting Agent: Fastest path via Fire Dept 1 → University → Park Central → Market Square, ETA 6 min.",
    medical:  "Dispatcher Agent: Cardiac/medical emergency — highest medical priority.\nResource Agent: Nearest available ambulance dispatched with paramedic crew.\nRouting Agent: Direct route via Hospital A → Station North → destination, ETA 4 min.",
    flood:    "Dispatcher Agent: Mass casualty flood event detected — CRITICAL.\nResource Agent: Rescue Squad + Ambulance deployed for water rescue operations.\nRouting Agent: Route avoiding flooded segments: Station East → Bridge East → Central → Industrial Zone.",
    collapse: "Dispatcher Agent: Structural collapse with trapped persons — CRITICAL.\nResource Agent: Heavy rescue + fire crew + medical standby assigned (3 units).\nRouting Agent: Multi-vehicle route coordination via Central Hub, ETA 5-7 min.",
    crime:    "Dispatcher Agent: Active armed incident — HIGH priority.\nResource Agent: 2 police units dispatched, ambulance on standby.\nRouting Agent: Police HQ → Market Square → destination, ETA 3 min.",
    accident: "Dispatcher Agent: Multi-vehicle collision, injuries confirmed.\nResource Agent: Ambulance + police unit assigned for medical and traffic control.\nRouting Agent: Bridge route optimized, ETA 5 min.",
  },

  // Unit pools per incident type — preferred assignments
  UNIT_POOLS: {
    fire:     { primary: ['FT-01','FT-02','FT-03'], secondary: ['AMB-01','AMB-02','AMB-03'] },
    medical:  { primary: ['AMB-01','AMB-02','AMB-03'], secondary: [] },
    accident: { primary: ['AMB-01','AMB-02','AMB-03'], secondary: ['POL-01','POL-02','POL-03'] },
    flood:    { primary: ['RES-01','RES-02'], secondary: ['AMB-01','AMB-02','AMB-03'] },
    collapse: { primary: ['RES-01','RES-02'], secondary: ['FT-01','FT-02','AMB-01','AMB-02'] },
    crime:    { primary: ['POL-01','POL-02','POL-03'], secondary: ['AMB-01','AMB-02'] },
  },

  // ── Core: pick nearest available units for an incident type ──────
  // Falls back gracefully when preferred units are all in use
  _pickUnits(incidentType, severity) {
    const pool = this.UNIT_POOLS[incidentType] || { primary: ['AMB-01','AMB-02','AMB-03'], secondary: [] };
    const allUnitIds = this.DEMO_UNITS.map(u => u.id);
    const available = (ids) => ids.filter(id => !this._usedUnits.has(id));

    const primaryAvail = available(pool.primary);
    const secondaryAvail = available(pool.secondary);
    const anyAvail = available(allUnitIds);

    let selected = [];

    if (severity === 'critical') {
      // Critical: up to 2 primary + 1 secondary
      selected = [...primaryAvail.slice(0, 2), ...secondaryAvail.slice(0, 1)];
    } else if (severity === 'high') {
      // High: 1 primary + 1 secondary if available
      selected = [...primaryAvail.slice(0, 1), ...secondaryAvail.slice(0, 1)];
    } else {
      // Medium/low: 1 primary only
      selected = primaryAvail.slice(0, 1);
    }

    // Fallback: if no primary available, use any free unit
    if (selected.length === 0) {
      selected = anyAvail.slice(0, severity === 'critical' ? 2 : 1);
    }

    return selected.length > 0 ? selected : null; // null = no units at all
  },

  idCounter: 1,
  demoIncidents: {},

  startDemo() {
    if (this.running) return;
    this.running = true;
    this._usedUnits = new Set();
    log('warning', 'DEMO MODE — using simulated data');

    // Seed first 3 incidents staggered
    this.DEMO_INCIDENTS.slice(0, 3).forEach((inc, i) => {
      setTimeout(() => this.addDemoIncident(inc), i * 600);
    });

    dashboard.updateUnits(this.DEMO_UNITS);
    dashboard.updateTopStats({ active_incidents: 3 });
    this.patchApiForDemo();
  },

  patchApiForDemo() {
    const self = this;

    api.getIncidents = async () => Object.values(self.demoIncidents);
    api.getUnits = async () => self.DEMO_UNITS.map(u => ({
      ...u,
      status: self._usedUnits.has(u.id) ? 'dispatched' : 'available'
    }));
    api.getStatus = async () => ({
      total_incidents: Object.keys(self.demoIncidents).length,
      active_incidents: Object.values(self.demoIncidents).filter(i => i.status !== 'resolved').length,
      resolved_incidents: Object.values(self.demoIncidents).filter(i => i.status === 'resolved').length,
      available_units: self.DEMO_UNITS.filter(u => !self._usedUnits.has(u.id)).length,
      dispatched_units: self._usedUnits.size,
      queue_size: 0,
    });

    api.createIncident = async (data) => {
      const id = `INC-DEMO${String(self.idCounter++).padStart(3,'0')}`;
      const severity = self.classifyLocally(data);
      // Priority score = base severity score + bonus for more people affected
      const base = { critical: 9.0, high: 7.0, medium: 5.0, low: 3.0 }[severity];
      const bonus = Math.min((data.num_affected || 1) * 0.05, 0.9);
      const score = Math.min(base + bonus, 10.0);
      const inc = {
        id, ...data,
        severity, priority_score: parseFloat(score.toFixed(2)),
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
      if (inc.status !== 'pending') throw new Error(`Already ${inc.status}`);

      // Severity-aware unit selection with availability tracking
      const selectedIds = self._pickUnits(inc.type, inc.severity);
      if (!selectedIds) throw new Error('No available units — all resources deployed');

      // Mark units as in-use
      selectedIds.forEach(id => self._usedUnits.add(id));

      inc.status = 'dispatched';
      inc.assigned_units = selectedIds;
      inc.estimated_response_time = inc.severity === 'critical' ? Math.floor(Math.random() * 3) + 2
                                   : inc.severity === 'high'     ? Math.floor(Math.random() * 4) + 3
                                   : Math.floor(Math.random() * 5) + 5;
      inc.ai_reasoning = self.DISPATCH_REASONING[inc.type] || self.DISPATCH_REASONING.medical;
      const route = self.DEMO_ROUTES[inc.type] || self.DEMO_ROUTES.medical;
      inc.route = route;

      setTimeout(() => {
        if (self.demoIncidents[id] && self.demoIncidents[id].status === 'dispatched') {
          self.demoIncidents[id].status = 'en_route';
          dashboard.loadData();
        }
      }, 2500);

      const unitObjects = selectedIds.map(uid => self.DEMO_UNITS.find(u => u.id === uid) || { id: uid, type: 'ambulance', name: uid });
      return {
        incident_id: id,
        assigned_units: unitObjects,
        routes: [route],
        estimated_response_times: [inc.estimated_response_time],
        ai_reasoning: inc.ai_reasoning,
        dispatcher_decision: `Severity ${inc.severity.toUpperCase()} — dispatched by priority queue (score: ${inc.priority_score}).`,
        resource_decision: `Selected ${selectedIds.join(', ')} based on incident type and availability.`,
        routing_decision: 'Optimal path computed, avoiding known blockages.',
      };
    };

    api.resolveIncident = async (id) => {
      const inc = self.demoIncidents[id];
      if (inc) {
        // Free up units
        (inc.assigned_units || []).forEach(uid => self._usedUnits.delete(uid));
        inc.status = 'resolved';
      }
      return { message: 'resolved' };
    };

    // ── Replan: tries AI reasoning first, falls back to nearest free units ──
    api.triggerReplan = async (data) => {
      const inc = self.demoIncidents[data.incident_id];
      if (!inc || inc.status === 'resolved') {
        return { action: 'hold', priority_adjustments: {}, reasoning: 'Incident already resolved — no replan needed.', incidents_affected: 0 };
      }

      // Release current units so they're available for reassignment
      (inc.assigned_units || []).forEach(uid => self._usedUnits.delete(uid));
      inc.assigned_units = [];

      // Try to get new units (simulates AI replan picking nearest free resources)
      const newIds = self._pickUnits(inc.type, inc.severity);

      let action, reasoning;

      if (newIds && newIds.length > 0) {
        // New units found — reassign
        newIds.forEach(id => self._usedUnits.add(id));
        inc.assigned_units = newIds;
        inc.status = 'dispatched';
        const newEta = Math.max(2, (inc.estimated_response_time || 5) - 1);
        inc.estimated_response_time = newEta;
        const route = self.DEMO_ROUTES[inc.type] || self.DEMO_ROUTES.medical;
        inc.route = route;

        action = 'reassign';
        const unitNames = newIds.map(uid => self.DEMO_UNITS.find(u => u.id === uid)?.name || uid).join(', ');
        reasoning = `Replanning Agent: Primary route blocked / conditions changed.\n` +
          `Fallback allocation activated — nearest available resources identified.\n` +
          `NEW UNITS ASSIGNED: ${unitNames}.\n` +
          `Updated ETA: ${newEta} min. Route recomputed avoiding blockage.`;

        return {
          action,
          priority_adjustments: {},
          reasoning,
          incidents_affected: 1,
          new_units: newIds.map(uid => self.DEMO_UNITS.find(u => u.id === uid)),
          new_route: route,
          new_eta: newEta,
        };
      } else {
        // No free units available at all
        action = 'hold';
        reasoning = `Replanning Agent: All available units currently deployed.\n` +
          `No free resources to reassign to [${data.incident_id}].\n` +
          `Incident placed in high-priority hold queue. Will auto-dispatch when a unit becomes available.`;
        return { action, priority_adjustments: {}, reasoning, incidents_affected: 0 };
      }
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
    log('warning', `DEMO: New ${inc.type.toUpperCase()} [${inc.severity.toUpperCase()}] @ ${inc.location_name}`);
    // Auto-dispatch by priority
    setTimeout(() => {
      if (window.dashboard) window.dashboard.autoDispatchByPriority();
    }, 400);
  },

  classifyLocally(data) {
    const desc = (data.description || '').toLowerCase();
    const type = data.type || '';
    const affected = data.num_affected || 1;
    if (['collapse', 'fire', 'flood'].includes(type) || desc.includes('trapped') || desc.includes('critical') || affected >= 8) return 'critical';
    if (['medical', 'accident', 'crime'].includes(type) || desc.includes('injury') || affected >= 4) return 'high';
    if (affected >= 2) return 'medium';
    return 'low';
  }
};