// tracking.js - Real-time GPS Tracking with Leaflet and Socket.io
const user = getUser();
if (!user) window.location.href = 'login.html';

let map;
let selectedVehicle = 'flight'; // Default selection

// Define multiple vehicles for the simulation
const vehicles = {
  bus: {
    id: 'VH-BUS-1', type: 'Express Coach', icon: '🚌', color: '#2ecc71',
    marker: null, line: null, coords: [],
    waypoints: [
      { lat: 28.6139, lng: 77.2090 }, { lat: 28.6200, lng: 77.2200 },
      { lat: 28.6350, lng: 77.2400 }, { lat: 28.6500, lng: 77.2600 },
      { lat: 28.6650, lng: 77.2800 }, { lat: 28.6800, lng: 77.3000 }
    ], idx: 0, speedRange: [30, 50]
  },
  train: {
    id: 'TR-EXP-9', type: 'High Speed Rail', icon: '🚄', color: '#3498db',
    marker: null, line: null, coords: [],
    waypoints: [
      { lat: 28.6139, lng: 77.2090 }, { lat: 28.4500, lng: 77.3500 },
      { lat: 28.3000, lng: 77.5000 }, { lat: 28.1500, lng: 77.6500 },
      { lat: 28.0000, lng: 77.8000 }, { lat: 27.8500, lng: 77.9500 }
    ], idx: 0, speedRange: [120, 150]
  },
  flight: {
    id: 'FL-AI-404', type: 'Boeing 737', icon: '✈️', color: '#e74c3c',
    marker: null, line: null, coords: [],
    waypoints: [
      { lat: 28.5562, lng: 77.1000 }, { lat: 26.5000, lng: 76.0000 },
      { lat: 24.5000, lng: 75.0000 }, { lat: 22.5000, lng: 74.0000 },
      { lat: 20.5000, lng: 73.0000 }, { lat: 19.0896, lng: 72.8656 }
    ], idx: 0, speedRange: [700, 850]
  }
};

document.addEventListener('DOMContentLoaded', () => {
  if (user) {
    document.getElementById('userName').textContent = user.name;
    document.getElementById('userAvatar').textContent = user.avatar || user.name.slice(0, 2).toUpperCase();
  }

  initMap();
  initSocket();
});

function initMap() {
  // Start map zoomed out slightly to see the flight path better
  map = L.map('map').setView([26.0, 75.0], 5);
  
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    subdomains: 'abcd', maxZoom: 19
  }).addTo(map);
  
  // Initialize markers for all vehicles
  Object.keys(vehicles).forEach(key => {
    const v = vehicles[key];
    const icon = L.divIcon({
      html: `<div style="background:${v.color};color:white;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 0 10px ${v.color};font-size:16px;">${v.icon}</div>`,
      className: 'custom-vehicle-icon', iconSize: [30, 30], iconAnchor: [15, 15]
    });
    const startPt = v.waypoints[0];
    v.marker = L.marker([startPt.lat, startPt.lng], { icon: icon }).addTo(map);
    v.line = L.polyline([], { color: v.color, weight: 3, opacity: 0.7 }).addTo(map);
    
    // Add popups to markers so you can click them
    v.marker.bindPopup(`<b>${v.id}</b><br>${v.type}`);
    
    // Select vehicle when marker is clicked on the map
    v.marker.on('click', () => {
      selectVehicle(key);
    });
  });
}

function initSocket() {
  const liveBadge = document.getElementById('liveBadge');
  const mapInfo = document.getElementById('mapInfo');
  
  try {
    if (typeof io === 'undefined') throw new Error('Socket.io not found');
    const socket = io();
    
    socket.on('connect', () => {
      liveBadge.innerHTML = '<span class="live-dot" style="background:#2ecc71"></span> LIVE GPS';
      liveBadge.style.color = '#2ecc71'; liveBadge.style.borderColor = '#2ecc71';
      mapInfo.textContent = 'GPS Signal Acquired. Receiving data...';
      setTimeout(() => mapInfo.style.display = 'none', 3000);
      logUpdate('Connected to tracking server. Waiting for GPS fix...');
    });

    socket.on('disconnect', () => {
      liveBadge.innerHTML = '<span class="live-dot" style="background:#e74c3c"></span> OFFLINE';
      liveBadge.style.color = '#e74c3c'; liveBadge.style.borderColor = '#e74c3c';
      mapInfo.textContent = 'Connection lost. Reconnecting...';
      mapInfo.style.display = 'block';
      logUpdate('Connection lost. Reconnecting...', true);
      startLocalSimulationFallback();
    });

    socket.on('connect_error', () => { startLocalSimulationFallback(); });
    socket.on('receiveLocation', (data) => { updateVehicleData(data, 'bus'); });
  } catch(e) {
    console.log("Socket.io not found, using local simulation");
    startLocalSimulationFallback();
  }
}

let localSimRunning = false;
function startLocalSimulationFallback() {
  if (localSimRunning) return;
  localSimRunning = true;
  
  const liveBadge = document.getElementById('liveBadge');
  const mapInfo = document.getElementById('mapInfo');
  
  liveBadge.innerHTML = '<span class="live-dot" style="background:#f39c12"></span> MULTI-TRACK';
  liveBadge.style.color = '#f39c12'; liveBadge.style.borderColor = '#f39c12';
  mapInfo.textContent = 'Tracking Multiple Vehicles Locally...';
  setTimeout(() => mapInfo.style.display = 'none', 4000);
  logUpdate('Simulating live data for Flight, Train, and Bus fleet.', true);

  setInterval(() => {
    // Pick a random vehicle to update
    const keys = Object.keys(vehicles);
    const key = keys[Math.floor(Math.random() * keys.length)];
    const v = vehicles[key];
    
    const point = v.waypoints[v.idx];
    const jitterLat = (Math.random() - 0.5) * (key === 'flight' ? 0.05 : 0.002);
    const jitterLng = (Math.random() - 0.5) * (key === 'flight' ? 0.05 : 0.002);

    const speedOffset = Math.floor(Math.random() * (v.speedRange[1] - v.speedRange[0]));
    
    const payload = {
      lat: parseFloat((point.lat + jitterLat).toFixed(6)),
      lng: parseFloat((point.lng + jitterLng).toFixed(6)),
      speed: v.speedRange[0] + speedOffset,
      heading: Math.floor(Math.random() * 360),
      vehicleId: v.id,
      timestamp: new Date().toISOString()
    };

    updateVehicleData(payload, key);
    v.idx = (v.idx + 1) % v.waypoints.length;
  }, 1000); // Faster updates for 3 vehicles
}

function selectVehicle(vKey) {
  selectedVehicle = vKey;
  
  // Update buttons UI
  document.querySelectorAll('.vehicle-selector .btn').forEach(btn => btn.classList.remove('active-selector'));
  document.getElementById(`sel-${vKey}`).classList.add('active-selector');
  
  // Immediately update the panel with the current state of the selected vehicle
  const v = vehicles[vKey];
  const lastPoint = v.coords[v.coords.length - 1] || v.waypoints[0];
  
  document.querySelector('.vehicle-icon').textContent = v.icon;
  document.querySelector('.vehicle-icon').style.background = v.color + '40';
  document.querySelector('.vehicle-icon').style.color = v.color;
  
  document.getElementById('vehicleId').textContent = v.id;
  document.querySelector('.vehicle-type').textContent = v.type;
  
  map.panTo(lastPoint);
}

function updateVehicleData(data, vKey) {
  const { lat, lng, speed, heading, vehicleId, timestamp } = data;
  const v = vehicles[vKey];
  
  // Update Map Marker & Line for all vehicles
  const newLatLng = [lat, lng];
  v.marker.setLatLng(newLatLng);
  
  v.coords.push(newLatLng);
  v.line.setLatLngs(v.coords);

  // ONLY update the side panel and pan map if this is the selected vehicle
  if (vKey === selectedVehicle) {
    map.panTo(newLatLng);

    document.getElementById('vSpeed').textContent = `${speed} km/h`;
    document.getElementById('vHeading').textContent = `${heading}°`;
    document.getElementById('vLat').textContent = lat.toFixed(4);
    document.getElementById('vLng').textContent = lng.toFixed(4);
    
    document.getElementById('currentPos').textContent = `${Math.abs(lat).toFixed(2)}°N, ${Math.abs(lng).toFixed(2)}°E`;
    
    // Log
    const timeStr = new Date(timestamp).toLocaleTimeString();
    logUpdate(`[${timeStr}] ${v.icon} ${vehicleId} updated: ${speed} km/h`);
  }
}

function logUpdate(msg, isError = false) {
  const feed = document.getElementById('updatesFeed');
  const div = document.createElement('div');
  div.className = 'update-item';
  if (isError) div.style.color = '#e74c3c';
  div.textContent = msg;
  
  feed.insertBefore(div, feed.firstChild);
  if (feed.children.length > 10) feed.removeChild(feed.lastChild);
}
