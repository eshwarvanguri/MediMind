// server.js — Express entry point
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const symptomRoutes = require('./routes/symptomRoutes');
const aiRoutes = require('./routes/aiRoutes');

const app = express();

// --- Middleware ---
app.use(cors());
app.use(express.json());

// --- Connect to MongoDB ---
connectDB();

// --- Routes ---
app.get('/', (req, res) => {
  res.json({ ok: true, service: 'medimind-backend' });
});
app.use('/api/auth', authRoutes);
app.use('/api/symptoms', symptomRoutes);
app.use('/api/ai', aiRoutes);

// --- 404 handler ---
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// --- Error handler ---
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Server error', error: err.message });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Backend running on http://localhost:${PORT}`);
});
