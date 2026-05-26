// controllers/symptomController.js
const SymptomLog = require('../models/SymptomLog');

// GET /api/symptoms
exports.list = async (req, res) => {
  try {
    const logs = await SymptomLog.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(logs);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/symptoms
exports.create = async (req, res) => {
  try {
    const { symptoms, notes, prediction, confidence } = req.body;
    if (!symptoms || !Array.isArray(symptoms) || symptoms.length === 0) {
      return res.status(400).json({ message: 'symptoms[] is required' });
    }
    const log = await SymptomLog.create({
      user: req.user._id,
      symptoms,
      notes: notes || '',
      prediction: prediction || null,
      confidence: confidence || null,
    });
    res.status(201).json(log);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// DELETE /api/symptoms/:id
exports.remove = async (req, res) => {
  try {
    const log = await SymptomLog.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!log) return res.status(404).json({ message: 'Log not found' });
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
