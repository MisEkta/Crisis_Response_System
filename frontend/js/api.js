// API Module — all backend communication
const API_BASE = 'http://localhost:8000';

const api = {
  async _fetch(method, path, body = null) {
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(API_BASE + path, opts);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || `HTTP ${res.status}`);
    }
    return res.json();
  },

  // Incidents
  createIncident: (data) => api._fetch('POST', '/incidents/', data),
  getIncidents: (activeOnly = false) => api._fetch('GET', `/incidents/?active_only=${activeOnly}`),
  getIncident: (id) => api._fetch('GET', `/incidents/${id}`),
  resolveIncident: (id) => api._fetch('PATCH', `/incidents/${id}/resolve`),

  // Dispatch
  dispatchIncident: (id) => api._fetch('POST', `/dispatch/${id}`),
  triggerReplan: (data) => api._fetch('POST', '/dispatch/replan', data),
  getUnits: () => api._fetch('GET', '/dispatch/units'),

  // Status
  getStatus: () => api._fetch('GET', '/status/'),
  getHealth: () => api._fetch('GET', '/status/health'),
  getMapNodes: () => api._fetch('GET', '/status/map-nodes'),
  resetSystem: () => api._fetch('POST', '/status/reset'),
};
