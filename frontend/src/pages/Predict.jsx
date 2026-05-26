// pages/Predict.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

// Match the feature names used in symptoms.csv / rf_model.pkl
const SYMPTOMS = [
  'fever',
  'cough',
  'fatigue',
  'headache',
  'sore_throat',
  'runny_nose',
  'body_ache',
  'nausea',
  'shortness_of_breath',
  'chest_pain',
];

export default function Predict() {
  const [selected, setSelected] = useState([]);
  const [notes, setNotes] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const navigate = useNavigate();

  const toggle = (s) =>
    setSelected((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );

  const handlePredict = async () => {
    setErr('');
    setResult(null);
    if (selected.length === 0) {
      setErr('Pick at least one symptom');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post('/ai/predict', { symptoms: selected });
      setResult(data);
    } catch (e) {
      setErr(e.response?.data?.message || 'Prediction failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveLog = async () => {
    await api.post('/symptoms', {
      symptoms: selected,
      notes,
      prediction: result?.prediction,
      confidence: result?.confidence,
    });
    navigate('/');
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Symptom Predictor</h1>
      <p className="text-sm text-slate-600">
        Select your symptoms. The Random Forest model will return the most likely condition,
        along with alternatives and which features it weighted most.
      </p>

      <div className="bg-white p-4 rounded-lg shadow-sm border">
        <h2 className="font-semibold mb-3">Symptoms</h2>
        <div className="flex flex-wrap gap-2">
          {SYMPTOMS.map((s) => (
            <button
              key={s}
              onClick={() => toggle(s)}
              className={`px-3 py-1.5 rounded-full text-sm border ${
                selected.includes(s)
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {s.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        <textarea
          placeholder="Notes (optional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full border rounded px-3 py-2 mt-4 text-sm"
          rows={2}
        />

        {err && <p className="text-red-600 text-sm mt-2">{err}</p>}

        <button
          onClick={handlePredict}
          disabled={loading}
          className="mt-4 px-4 py-2 bg-brand-600 text-white rounded hover:bg-brand-700 disabled:opacity-50"
        >
          {loading ? 'Analyzing...' : '🔮 Predict'}
        </button>
      </div>

      {result && (
        <div className="bg-white p-4 rounded-lg shadow-sm border space-y-4">
          <div>
            <div className="text-sm text-slate-500">Most likely condition</div>
            <div className="text-3xl font-bold text-brand-700">{result.prediction}</div>
            <div className="text-sm text-slate-600">
              Confidence: {(result.confidence * 100).toFixed(1)}%
            </div>
          </div>

          <div>
            <div className="text-sm font-semibold mb-1">Top-3 candidates</div>
            <div className="space-y-1">
              {result.top_3.map((c) => (
                <div key={c.disease} className="flex items-center gap-2">
                  <div className="w-32 text-sm">{c.disease}</div>
                  <div className="flex-1 bg-slate-100 rounded h-2 overflow-hidden">
                    <div
                      className="bg-brand-500 h-full"
                      style={{ width: `${c.probability * 100}%` }}
                    />
                  </div>
                  <div className="text-sm w-12 text-right">
                    {(c.probability * 100).toFixed(0)}%
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="text-sm font-semibold mb-1">
              Top features the model relies on (global importance)
            </div>
            <ul className="text-sm text-slate-600">
              {result.feature_importance.map((f) => (
                <li key={f.feature}>
                  • {f.feature.replace(/_/g, ' ')} — {(f.importance * 100).toFixed(1)}%
                </li>
              ))}
            </ul>
          </div>

          <button
            onClick={handleSaveLog}
            className="px-4 py-2 bg-emerald-600 text-white rounded hover:bg-emerald-700"
          >
            Save to my log
          </button>
        </div>
      )}

      <div className="text-xs text-slate-500 border-t pt-3">
        ⚠️ Educational only — not medical advice.
      </div>
    </div>
  );
}
