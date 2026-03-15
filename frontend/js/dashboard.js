// Dashboard Module — UI state & interactions
const dashboard = {
  selectedIncidentId: null,
  incidents: {},
  units: [],
  pollInterval: null,

  init() {
    window.dashboard = this;
    initMap();
    this.bindTabs();
    this.bindModal();
    this.startPolling();
    this.updateClock();
    setInterval(() => this.updateClock(), 1000);
    this.checkHealth();
    log('info', 'Crisis Response Coordinator online');
    log('info', 'Agents: Dispatcher | Resource | Routing | Replanning');
  },

  updateClock() {
    const now = new Date();
    document.getElementById('clock').textContent =
      now.toUTCString().slice(17, 25) + ' UTC';
  },

  async checkHealth() {
    try {
      const h = await api.getHealth();
      log('success', `System operational — ${h.services.city_graph}`);
      document.getElementById('system-status').className = 'status-pill operational';
      document.getElementById('system-status').innerHTML =
        '<span class="dot-pulse"></span>OPERATIONAL';
    } catch (e) {
      log('warning', 'Backend offline — running in demo mode');
      document.getElementById('system-status').className = 'status-pill alert';
      document.getElementById('system-status').innerHTML =
        '<span class="dot-pulse"></span>DEMO MODE';
      simulation.startDemo();
    }
  },

  startPolling() {
    this.loadData();
    this.pollInterval = setInterval(() => this.loadData(), 4000);
  },

  async loadData() {
    try {
      const [incidents, units, status] = await Promise.all([
        api.getIncidents(),
        api.getUnits(),
        api.getStatus(),
      ]);
      this.updateIncidents(incidents);
      this.updateUnits(units);
      this.updateTopStats(status);
    } catch (e) {
      // silently fail if backend is down (demo mode handles it)
    }
  },

  updateIncidents(incidents) {
    // Sort by priority desc
    incidents.sort((a, b) => b.priority_score - a.priority_score);

    const list = document.getElementById('incident-list');
    const newIds = new Set(incidents.map(i => i.id));

    // Remove resolved ones from map
    Object.keys(this.incidents).forEach(id => {
      if (!newIds.has(id)) removeIncidentMarker(id);
    });

    // Clear & rebuild list
    list.innerHTML = '';
    incidents.forEach(inc => {
      this.incidents[inc.id] = inc;
      addOrUpdateIncidentMarker(inc);
      list.appendChild(this.buildIncidentCard(inc));
    });

    document.getElementById('incident-count').textContent = incidents.length;
  },

  buildIncidentCard(inc) {
    const card = document.createElement('div');
    card.className = `incident-card severity-${inc.severity}`;
    card.dataset.id = inc.id;
    if (inc.id === this.selectedIncidentId) card.classList.add('selected');

    const typeEmojis = { fire:'🔥', medical:'🏥', accident:'🚗', flood:'🌊', collapse:'🏚️', crime:'🚨' };

    card.innerHTML = `
      <div class="inc-header">
        <span class="inc-id">${inc.id}</span>
        <span class="severity-badge ${inc.severity}">${inc.severity}</span>
      </div>
      <div class="inc-type">
        <span>${typeEmojis[inc.type] || '⚠️'}</span>
        ${inc.type.toUpperCase()}
      </div>
      <div class="inc-location">${inc.location_name}</div>
      <div class="inc-status">
        <span class="status-tag ${inc.status}">${inc.status.replace('_', ' ')}</span>
        <div class="priority-bar">
          <div class="priority-fill" style="width:${inc.priority_score * 10}%"></div>
        </div>
      </div>
    `;
    card.addEventListener('click', () => this.selectIncident(inc.id));
    return card;
  },

  selectIncident(id) {
    this.selectedIncidentId = id;

    // Update card highlights
    document.querySelectorAll('.incident-card').forEach(c => {
      c.classList.toggle('selected', c.dataset.id === id);
    });

    const inc = this.incidents[id];
    if (!inc) return;

    // Pan map
    panToIncident(inc);
    if (incidentMarkers[id]) incidentMarkers[id].openPopup();

    // Dispatch is automatic — keep manual button hidden
    const btn = document.getElementById('btn-dispatch');
    btn.classList.remove('visible');

    // Draw route if dispatched
    clearRoutes();
    if (inc.route && inc.route.length > 0) {
      const colors = ['#00d4ff', '#ff6600', '#aa44ff', '#44ff88'];
      drawRoute(inc.route, colors[0]);
    }

    // Show detail tab
    this.showTab('detail');
    this.renderDetail(inc);
  },

  renderDetail(inc) {
    const container = document.getElementById('incident-detail');
    if (!inc) {
      container.innerHTML = `<div class="detail-empty">
        <div style="font-size:28px">📡</div>
        <div>SELECT AN INCIDENT</div>
        <div style="color: #1a2540">TO VIEW DETAILS</div>
      </div>`;
      return;
    }

    const unitChips = inc.assigned_units?.map(uid => {
      const unit = this.units.find(u => u.id === uid);
      const type = unit?.type || 'ambulance';
      const emoji = { ambulance: '🚑', fire_truck: '🚒', police: '🚔', rescue: '🚁' }[type] || '🚗';
      return `<span class="unit-chip ${type}">${emoji} ${uid}</span>`;
    }).join('') || '<span style="color:var(--text-dim);font-size:11px">None assigned</span>';

    container.innerHTML = `
      <div class="detail-section">
        <div class="detail-label">Incident ID</div>
        <div class="detail-value mono">${inc.id}</div>
      </div>
      <div class="detail-section">
        <div class="detail-label">Type & Severity</div>
        <div class="detail-value" style="display:flex;gap:8px;align-items:center">
          <span class="severity-badge ${inc.severity}">${inc.severity}</span>
          <span style="text-transform:uppercase;font-weight:600">${inc.type}</span>
          <span style="margin-left:auto;font-family:'Share Tech Mono';font-size:11px;color:var(--accent-warning)">
            P:${inc.priority_score?.toFixed(1)}
          </span>
        </div>
      </div>
      <div class="detail-section">
        <div class="detail-label">Location</div>
        <div class="detail-value">${inc.location_name}</div>
        <div class="detail-value mono">${inc.location.lat.toFixed(4)}, ${inc.location.lng.toFixed(4)}</div>
      </div>
      <div class="detail-section">
        <div class="detail-label">Description</div>
        <div class="detail-value" style="font-size:12px;color:var(--text-mid)">${inc.description}</div>
      </div>
      <div class="detail-section">
        <div class="detail-label">Status</div>
        <div style="display:flex;gap:8px;align-items:center">
          <span class="status-tag ${inc.status}">${inc.status.replace('_',' ')}</span>
          ${inc.estimated_response_time ? `<span style="font-family:'Share Tech Mono';font-size:10px;color:var(--accent-success)">ETA ${inc.estimated_response_time} min</span>` : ''}
        </div>
      </div>
      <div class="detail-section">
        <div class="detail-label">Assigned Units</div>
        <div>${unitChips}</div>
      </div>
      <div class="detail-section">
        <div class="detail-label">AI Dispatcher Reasoning</div>
        <div class="ai-reasoning-box">${inc.ai_reasoning || 'Awaiting analysis...'}</div>
      </div>
      ${inc.status !== 'resolved' && inc.status !== 'pending' ? `
      <button onclick="dashboard.resolveIncident('${inc.id}')" style="
        width:100%; padding:8px; margin-top:8px;
        background: rgba(0,255,136,0.05); border: 1px solid rgba(0,255,136,0.2);
        border-radius:5px; color:var(--accent-success);
        font-family:'Share Tech Mono'; font-size:11px; letter-spacing:2px;
        cursor:pointer; text-transform:uppercase; transition: all 0.2s;
      " onmouseover="this.style.background='rgba(0,255,136,0.1)'"
         onmouseout="this.style.background='rgba(0,255,136,0.05)'">
        ✓ Mark Resolved
      </button>` : ''}
    `;
  },

  updateUnits(units) {
    this.units = units;
    const panel = document.getElementById('units-panel');
    panel.innerHTML = '';

    const unitEmojis = { ambulance: '🚑', fire_truck: '🚒', police: '🚔', rescue: '🚁' };

    units.forEach(unit => {
      const row = document.createElement('div');
      row.className = 'unit-row';
      row.innerHTML = `
        <div class="unit-icon ${unit.type}">${unitEmojis[unit.type] || '🚗'}</div>
        <div class="unit-info">
          <div class="unit-name">${unit.name}</div>
          <div class="unit-loc">${unit.location_name || ''}</div>
        </div>
        <div class="unit-status-dot ${unit.status}" title="${unit.status}"></div>
      `;
      panel.appendChild(row);
    });

    updateUnitMarkers(units);

    // Update unit counts in top stats
    const available = units.filter(u => u.status === 'available').length;
    document.getElementById('stat-units').textContent = available;
  },

  updateTopStats(status) {
    document.getElementById('stat-active').textContent = status.active_incidents || 0;
    document.getElementById('stat-critical').textContent =
      Object.values(this.incidents).filter(i => i.severity === 'critical' && i.status !== 'resolved').length;
  },

  async dispatchSelected() {
    const id = document.getElementById('btn-dispatch').dataset.incidentId;
    if (!id) return;

    const btn = document.getElementById('btn-dispatch');
    btn.classList.add('loading');
    btn.innerHTML = '<div class="spinner"></div> DISPATCHING...';

    try {
      const result = await api.dispatchIncident(id);
      toast(`Dispatched ${result.assigned_units.length} unit(s) to ${id}`, 'success');
      log('success', `DISPATCH [${id}] — ${result.assigned_units.map(u => u.name).join(', ')}`);
      log('info', `Route ETA: ${Math.min(...result.estimated_response_times)} min`);

      // Draw routes for each unit
      clearRoutes();
      const colors = ['#00d4ff', '#ff6600', '#aa44ff', '#44ff88'];
      result.routes.forEach((route, i) => drawRoute(route, colors[i % colors.length]));

      await this.loadData();
      if (this.selectedIncidentId === id) {
        this.renderDetail(this.incidents[id]);
      }
    } catch (e) {
      toast(`Dispatch failed: ${e.message}`, 'error');
      log('error', `DISPATCH FAILED [${id}]: ${e.message}`);
    }

    btn.classList.remove('loading');
    btn.classList.remove('visible');
  },

  async resolveIncident(id) {
    try {
      await api.resolveIncident(id);
      toast(`Incident ${id} resolved`, 'success');
      log('success', `RESOLVED [${id}]`);
      removeIncidentMarker(id);
      clearRoutes();
      document.getElementById('btn-dispatch').classList.remove('visible');
      await this.loadData();
      this.selectedIncidentId = null;
      this.renderDetail(null);
    } catch (e) {
      toast(`Error: ${e.message}`, 'error');
    }
  },

  async triggerReplan() {
    const id = this.selectedIncidentId;
    if (!id) { toast('Select an incident first', 'warning'); return; }

    try {
      const result = await api.triggerReplan({
        incident_id: id,
        reason: 'road_blocked',
        blocked_coordinates: null
      });
      toast(`Replan: ${result.action} — ${result.incidents_affected} affected`, 'info');
      log('warning', `REPLAN triggered: ${result.action}`);
      log('info', result.reasoning.slice(0, 80));
      await this.loadData();
    } catch (e) {
      toast(`Replan failed: ${e.message}`, 'error');
    }
  },

  bindTabs() {
    document.querySelectorAll('.panel-tab').forEach(tab => {
      tab.addEventListener('click', () => this.showTab(tab.dataset.tab));
    });
  },

  showTab(name) {
    document.querySelectorAll('.panel-tab').forEach(t =>
      t.classList.toggle('active', t.dataset.tab === name));
    document.querySelectorAll('.tab-content').forEach(c =>
      c.classList.toggle('active', c.dataset.tab === name));
  },

  bindModal() {
    document.getElementById('btn-new-incident').addEventListener('click', () => {
      document.getElementById('modal-overlay').classList.add('open');
    });
    document.getElementById('modal-close').addEventListener('click', () => {
      document.getElementById('modal-overlay').classList.remove('open');
    });
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
      if (e.target === document.getElementById('modal-overlay'))
        document.getElementById('modal-overlay').classList.remove('open');
    });
    document.getElementById('incident-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.submitIncident();
    });
    document.getElementById('btn-dispatch').addEventListener('click', () => this.dispatchSelected());
    document.getElementById('btn-replan').addEventListener('click', () => this.triggerReplan());
  },

  async submitIncident() {
    const form = document.getElementById('incident-form');
    const data = {
      type: document.getElementById('f-type').value,
      description: document.getElementById('f-desc').value,
      location_name: document.getElementById('f-location').value,
      pincode: document.getElementById('f-pincode').value || null,
      location: {
        lat: parseFloat(document.getElementById('f-lat').value) || 28.700,
        lng: parseFloat(document.getElementById('f-lng').value) || 77.100,
      },
      num_affected: parseInt(document.getElementById('f-affected').value) || 1,
    };

    const btn = document.getElementById('form-submit-btn');
    btn.textContent = 'SUBMITTING...';
    btn.disabled = true;

    try {
      const incident = await api.createIncident(data);
      toast(`Incident ${incident.id} created — ${incident.severity.toUpperCase()} severity`, 'warning');
      log('warning', `NEW INCIDENT [${incident.id}] ${incident.type.toUpperCase()} @ ${incident.location_name}`);
      log('info', `AI: ${incident.ai_reasoning?.slice(0, 60)}...`);

      document.getElementById('modal-overlay').classList.remove('open');
      form.reset();

      await this.loadData();
      this.selectIncident(incident.id);

      // Flash the new card
      const card = document.querySelector(`[data-id="${incident.id}"]`);
      if (card) card.classList.add('new-flash');

      // AUTO-DISPATCH: dispatch all pending incidents sorted by priority (severity + people affected)
      await this.autoDispatchByPriority();

    } catch (e) {
      toast(`Error: ${e.message}`, 'error');
    }

    btn.textContent = 'REPORT INCIDENT';
    btn.disabled = false;
  },

  // Fetches all pending incidents, sorts by priority_score desc, dispatches in order.
  // Higher severity and more people affected = dispatched first.
  async autoDispatchByPriority() {
    try {
      const all = await api.getIncidents();
      const pending = all
        .filter(i => i.status === 'pending')
        .sort((a, b) => b.priority_score - a.priority_score);

      if (pending.length === 0) return;

      log('info', `AUTO-DISPATCH: ${pending.length} pending incident(s) — sorted by priority`);

      for (const inc of pending) {
        try {
          log('info', `AUTO-DISPATCH ▶ [${inc.id}] P:${inc.priority_score?.toFixed(1)} ${inc.severity.toUpperCase()} ${inc.type.toUpperCase()}`);
          const result = await api.dispatchIncident(inc.id);
          toast(`Auto-dispatched ${result.assigned_units.length} unit(s) → ${inc.id} (${inc.severity})`, 'success');
          log('success', `DISPATCHED [${inc.id}] — ${result.assigned_units.map(u => u.name || u.id).join(', ')} | ETA ${Math.min(...result.estimated_response_times)} min`);

          if (inc.id === this.selectedIncidentId) {
            clearRoutes();
            const colors = ['#00d4ff', '#ff6600', '#aa44ff', '#44ff88'];
            result.routes.forEach((route, i) => drawRoute(route, colors[i % colors.length]));
          }
        } catch (err) {
          log('error', `AUTO-DISPATCH FAILED [${inc.id}]: ${err.message}`);
        }
      }

      await this.loadData();
      if (this.selectedIncidentId) {
        this.renderDetail(this.incidents[this.selectedIncidentId]);
      }
    } catch (e) {
      log('error', `AUTO-DISPATCH ERROR: ${e.message}`);
    }
  },
};

// Helper: toast notifications
function toast(msg, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

// Helper: system log
function log(type, msg) {
  const panel = document.getElementById('log-panel');
  const entry = document.createElement('div');
  entry.className = `log-entry ${type}`;
  const time = new Date().toTimeString().slice(0, 8);
  entry.innerHTML = `<span class="log-time">${time}</span>${msg}`;
  panel.prepend(entry);
  // Keep last 60 entries
  while (panel.children.length > 60) panel.lastChild.remove();
}