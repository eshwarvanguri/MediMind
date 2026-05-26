// models/SymptomLog.js
const mongoose = require('mongoose');

const symptomLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    symptoms: { type: [String], required: true },         // e.g. ['fever', 'cough']
    notes: { type: String, default: '' },
    prediction: { type: String, default: null },          // result from RF model
    confidence: { type: Number, default: null },          // probability from RF
  },
  { timestamps: true }
);

module.exports = mongoose.model('SymptomLog', symptomLogSchema);
