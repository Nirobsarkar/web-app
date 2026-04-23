const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

// ─── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// ─── Helpers ──────────────────────────────────────────────────────────────────
function readData() {
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}
function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// ─── Auth Routes ──────────────────────────────────────────────────────────────
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  const data = readData();
  const user = data.users.find(u => u.email === email && u.password === password);
  if (user) {
    const { password: _, ...safeUser } = user;
    res.json({ success: true, user: safeUser });
  } else {
    res.status(401).json({ success: false, message: 'Invalid email or password' });
  }
});

// ─── Booking Routes ───────────────────────────────────────────────────────────
app.get('/api/bookings/:userId', (req, res) => {
  const userId = parseInt(req.params.userId);
  const data = readData();
  const bookings = data.bookings.filter(b => b.userId === userId);
  res.json({ success: true, bookings });
});

app.post('/api/bookings', (req, res) => {
  const { userId, source, destination, date, type, paymentMethod } = req.body;
  if (!userId || !source || !destination || !date || !paymentMethod) {
    return res.status(400).json({ success: false, message: 'All fields are required' });
  }
  const data = readData();
  const prices = { Flight: Math.floor(Math.random() * 8000) + 3000, 'Express Train': Math.floor(Math.random() * 3000) + 1000, Train: Math.floor(Math.random() * 2000) + 500, Bus: Math.floor(Math.random() * 1000) + 300 };
  const newBooking = {
    id: 'BK' + String(Date.now()).slice(-6),
    userId: parseInt(userId),
    source,
    destination,
    date,
    status: 'Pending',
    type: type || 'Train',
    paymentMethod,
    price: prices[type] || 1200,
    createdAt: new Date().toISOString()
  };
  data.bookings.push(newBooking);
  writeData(data);
  res.json({ success: true, booking: newBooking });
});

app.patch('/api/bookings/:id/cancel', (req, res) => {
  const data = readData();
  const idx = data.bookings.findIndex(b => b.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Booking not found' });
  data.bookings[idx].status = 'Cancelled';
  writeData(data);
  res.json({ success: true, booking: data.bookings[idx] });
});

app.delete('/api/bookings/:id', (req, res) => {
  const data = readData();
  const initialLength = data.bookings.length;
  data.bookings = data.bookings.filter(b => b.id !== req.params.id);
  if (data.bookings.length === initialLength) return res.status(404).json({ success: false, message: 'Booking not found' });
  writeData(data);
  res.json({ success: true, message: 'Booking deleted' });
});

// ─── Catch-all: serve frontend ────────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ─── Real-Time Tracking via Socket.io ─────────────────────────────────────────
let currentLat = 28.6139;
let currentLng = 77.2090;
let trackingInterval = null;

// Simulate a route: New Delhi → nearby coordinates
const routeWaypoints = [
  { lat: 28.6139, lng: 77.2090 },
  { lat: 28.6200, lng: 77.2200 },
  { lat: 28.6350, lng: 77.2400 },
  { lat: 28.6500, lng: 77.2600 },
  { lat: 28.6650, lng: 77.2800 },
  { lat: 28.6800, lng: 77.3000 },
  { lat: 28.6950, lng: 77.3200 },
  { lat: 28.7100, lng: 77.3400 },
  { lat: 28.7000, lng: 77.3600 },
  { lat: 28.6850, lng: 77.3400 },
  { lat: 28.6700, lng: 77.3200 },
  { lat: 28.6550, lng: 77.3000 },
  { lat: 28.6400, lng: 77.2800 },
  { lat: 28.6250, lng: 77.2600 },
  { lat: 28.6139, lng: 77.2090 }
];
let waypointIdx = 0;

io.on('connection', (socket) => {
  console.log(`[Socket] Client connected: ${socket.id}`);

  // Start tracking simulation for this client
  const interval = setInterval(() => {
    const point = routeWaypoints[waypointIdx];
    const jitterLat = (Math.random() - 0.5) * 0.0010;
    const jitterLng = (Math.random() - 0.5) * 0.0010;

    const payload = {
      lat: parseFloat((point.lat + jitterLat).toFixed(6)),
      lng: parseFloat((point.lng + jitterLng).toFixed(6)),
      speed: Math.floor(Math.random() * 40) + 40,
      heading: Math.floor(Math.random() * 360),
      vehicleId: 'VH-2024-DELTA',
      timestamp: new Date().toISOString()
    };

    socket.emit('receiveLocation', payload);
    waypointIdx = (waypointIdx + 1) % routeWaypoints.length;
  }, 2500);

  socket.on('sendLocation', (data) => {
    console.log('[Location from client]', data);
    io.emit('receiveLocation', data);
  });

  socket.on('disconnect', () => {
    clearInterval(interval);
    console.log(`[Socket] Client disconnected: ${socket.id}`);
  });
});

// ─── Start Server ─────────────────────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`\n🚀 Travel Management System running at http://localhost:${PORT}\n`);
});
