// Map Module — Leaflet.js rendering
let map;
let incidentMarkers = {};
let unitMarkers = {};
let routeLines = [];
let cityNodeMarkers = [];

const UNIT_ICONS = {
  ambulance: { emoji: '🚑', color: '#00d4ff' },
  fire_truck: { emoji: '🚒', color: '#ff4400' },
  police:    { emoji: '🚔', color: '#4488ff' },
  rescue:    { emoji: '🚁', color: '#aa44ff' },
};

const INCIDENT_ICONS = {
  fire:     { emoji: '🔥', color: '#ff2244' },
  medical:  { emoji: '🏥', color: '#00d4ff' },
  accident: { emoji: '🚗', color: '#ff6600' },
  flood:    { emoji: '🌊', color: '#0088ff' },
  collapse: { emoji: '🏚️', color: '#ff8800' },
  crime:    { emoji: '🚨', color: '#ff00aa' },
};

const SEVERITY_COLORS = {
  critical: '#ff2244',
  high: '#ff6600',
  medium: '#ffcc00',
  low: '#44ff88',
};

function createDivIcon(emoji, color, size = 36, pulse = false) {
  const pulseStyle = pulse
    ? `box-shadow: 0 0 0 0 ${color}88; animation: markerPulse 1.5s ease-in-out infinite;`
    : '';
  return L.divIcon({
    html: `<div style="
      width:${size}px; height:${size}px;
      background: radial-gradient(circle, ${color}22, ${color}08);
      border: 2px solid ${color};
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      font-size: ${size * 0.45}px;
      ${pulseStyle}
    ">${emoji}</div>`,
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function initMap() {
  map = L.map('map', {
    center: [28.700, 77.100],
    zoom: 13,
    zoomControl: true,
    attributionControl: false,
  });

  // OpenStreetMap tiles (dark mode via CSS filter in style.css)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    className: 'map-tiles'
  }).addTo(map);

  // Add CSS for pulse animation to document
  const style = document.createElement('style');
  style.textContent = `
    @keyframes markerPulse {
      0% { box-shadow: 0 0 0 0 rgba(255,34,68,0.7); }
      70% { box-shadow: 0 0 0 12px rgba(255,34,68,0); }
      100% { box-shadow: 0 0 0 0 rgba(255,34,68,0); }
    }
  `;
  document.head.appendChild(style);

  return map;
}

function addOrUpdateIncidentMarker(incident) {
  const iconDef = INCIDENT_ICONS[incident.type] || { emoji: '⚠️', color: '#ffaa00' };
  const color = SEVERITY_COLORS[incident.severity] || iconDef.color;
  const isPending = incident.status === 'pending';
  const icon = createDivIcon(iconDef.emoji, color, 40, isPending);

  const popupContent = `
    <div style="font-family: 'Share Tech Mono', monospace; min-width: 180px;">
      <div style="color: ${color}; font-weight: 700; font-size: 12px; letter-spacing: 2px; margin-bottom: 6px;">
        ${incident.id}
      </div>
      <div style="font-size: 11px; color: #7a9cc0; margin-bottom: 4px;">
        TYPE: <span style="color: #e8f4ff">${incident.type.toUpperCase()}</span>
      </div>
      <div style="font-size: 11px; color: #7a9cc0; margin-bottom: 4px;">
        SEVERITY: <span style="color: ${color}">${incident.severity.toUpperCase()}</span>
      </div>
      <div style="font-size: 11px; color: #7a9cc0; margin-bottom: 4px;">
        STATUS: <span style="color: #e8f4ff">${incident.status.replace('_', ' ').toUpperCase()}</span>
      </div>
      <div style="font-size: 10px; color: #3d5a7a; margin-top: 6px; line-height: 1.4;">
        ${incident.location_name}
      </div>
      ${incident.estimated_response_time ? `<div style="font-size: 10px; color: #00ff88; margin-top: 4px;">ETA: ${incident.estimated_response_time} min</div>` : ''}
    </div>
  `;

  if (incidentMarkers[incident.id]) {
    incidentMarkers[incident.id]
      .setLatLng([incident.location.lat, incident.location.lng])
      .setIcon(icon)
      .setPopupContent(popupContent);
  } else {
    const marker = L.marker([incident.location.lat, incident.location.lng], { icon })
      .addTo(map)
      .bindPopup(popupContent);

    marker.on('click', () => {
      window.dashboard && window.dashboard.selectIncident(incident.id);
    });

    incidentMarkers[incident.id] = marker;
  }
}

function removeIncidentMarker(incidentId) {
  if (incidentMarkers[incidentId]) {
    map.removeLayer(incidentMarkers[incidentId]);
    delete incidentMarkers[incidentId];
  }
}

function drawRoute(routeCoords, color = '#00d4ff') {
  if (!routeCoords || routeCoords.length < 2) return;

  const latlngs = routeCoords.map(c => [c.lat, c.lng]);
  const line = L.polyline(latlngs, {
    color,
    weight: 3,
    opacity: 0.8,
    dashArray: '8, 6',
    lineCap: 'round',
  }).addTo(map);

  // Animated dashes via offset
  let offset = 0;
  const animate = () => {
    offset = (offset + 1) % 14;
    line.setStyle({ dashOffset: `-${offset}` });
    requestAnimationFrame(animate);
  };
  animate();

  routeLines.push(line);
  return line;
}

function clearRoutes() {
  routeLines.forEach(l => map.removeLayer(l));
  routeLines = [];
}

function panToIncident(incident) {
  map.flyTo([incident.location.lat, incident.location.lng], 14, {
    duration: 1,
    easeLinearity: 0.5,
  });
}

function updateUnitMarkers(units) {
  // Remove old
  Object.values(unitMarkers).forEach(m => map.removeLayer(m));
  unitMarkers = {};

  units.forEach(unit => {
    if (unit.status === 'available') {
      const iconDef = UNIT_ICONS[unit.type] || { emoji: '🚗', color: '#888' };
      const icon = createDivIcon(iconDef.emoji, iconDef.color, 28, false);
      const marker = L.marker([unit.location.lat, unit.location.lng], {
        icon,
        opacity: 0.7,
        zIndexOffset: -100,
      }).addTo(map);
      marker.bindTooltip(unit.name, {
        permanent: false,
        direction: 'top',
        className: 'unit-tooltip'
      });
      unitMarkers[unit.id] = marker;
    }
  });
}
