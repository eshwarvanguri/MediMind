// controllers/aiController.js
// This controller is a thin proxy. The Express layer handles auth + persistence;
// the actual ML work happens in the Python FastAPI microservice.
const axios = require('axios');
const SymptomLog = require('../models/SymptomLog');

const ML = process.env.ML_SERVICE_URL || 'http://localhost:8000';

// POST /api/ai/predict   { symptoms: [...] }
exports.predict = async (req, res) => {
  try {
    const { symptoms } = req.body;
    if (!Array.isArray(symptoms) || symptoms.length === 0) {
      return res.status(400).json({ message: 'symptoms[] is required' });
    }
    const { data } = await axios.post(`${ML}/predict`, { symptoms });
    res.json(data);
  } catch (err) {
    console.error('predict error:', err.message);
    res.status(500).json({ message: 'ML service error', error: err.message });
  }
};

// POST /api/ai/ask   { question: "..." }
exports.ask = async (req, res) => {
  try {
    const { question } = req.body;
    if (!question) return res.status(400).json({ message: 'question is required' });
    const { data } = await axios.post(`${ML}/ask`, { question });
    res.json(data);
  } catch (err) {
    console.error('ask error:', err.message);
    res.status(500).json({ message: 'ML service error', error: err.message });
  }
};

// POST /api/ai/summarize — summarize this user's recent symptom logs
exports.summarize = async (req, res) => {
  try {
    const logs = await SymptomLog.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(10);
    if (logs.length === 0) {
      return res.json({ summary: 'No symptom logs yet.' });
    }
    const payload = logs.map((l) => ({
      date: l.createdAt,
      symptoms: l.symptoms,
      notes: l.notes,
      prediction: l.prediction,
    }));
    const { data } = await axios.post(`${ML}/summarize`, { logs: payload });
    res.json(data);
  } catch (err) {
    console.error('summarize error:', err.message);
    res.status(500).json({ message: 'ML service error', error: err.message });
  }
};
