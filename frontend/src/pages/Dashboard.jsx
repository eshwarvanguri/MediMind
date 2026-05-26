// pages/Dashboard.jsx
import { useEffect, useState } from 'react';
import api from '../services/api';

export default function Dashboard() {
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState('');
  const [loadingSummary, setLoadingSummary] = useState(false);

  const fetchLogs = async () => {
    const { data } = await api.get('/symptoms');
    setLogs(data);
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const handleDelete = async (id) => {
    if (!confirm('Delete this log?')) return;
    await api.delete(`/symptoms/${id}`);
    fetchLogs();
  };

  const handleSummarize = async () => {
    setLoadingSummary(true);
    setSummary('');
    try {
      const { data } = await api.post('/ai/summarize');
      setSummary(data.summary);
    } catch (e) {
      setSummary('Error: ' + (e.response?.data?.message || e.message));
    } finally {
      setLoadingSummary(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Your symptom history</h1>
        <button
          onClick={handleSummarize}
          disabled={loadingSummary || logs.length === 0}
          className="px-4 py-2 bg-brand-600 text-white rounded hover:bg-brand-700 disabled:opacity-50"
        >
          {loadingSummary ? 'Generating...' : '✨ LLM Summary'}
        </button>
      </div>

      {summary && (
        <div className="bg-amber-50 border border-amber-200 p-4 rounded">
          <h3 className="font-semibold mb-2">Doctor-ready summary</h3>
          <p className="text-sm whitespace-pre-wrap">{summary}</p>
        </div>
      )}

      {logs.length === 0 ? (
        <p className="text-slate-500">
          No logs yet. Use the <strong>Predict</strong> page to add one.
        </p>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border divide-y">
          {logs.map((log) => (
            <div key={log._id} className="p-4 flex justify-between items-start">
              <div>
                <div className="text-xs text-slate-500 mb-1">
                  {new Date(log.createdAt).toLocaleString()}
                </div>
                <div className="flex flex-wrap gap-1 mb-1">
                  {log.symptoms.map((s) => (
                    <span
                      key={s}
                      className="bg-slate-100 px-2 py-0.5 rounded text-xs"
                    >
                      {s}
                    </span>
                  ))}
                </div>
                {log.prediction && (
                  <div className="text-sm">
                    Model guess:{' '}
                    <span className="font-medium text-brand-700">{log.prediction}</span>
                    {log.confidence && (
                      <span className="text-slate-500">
                        {' '}
                        ({(log.confidence * 100).toFixed(0)}%)
                      </span>
                    )}
                  </div>
                )}
                {log.notes && (
                  <div className="text-sm text-slate-600 mt-1">{log.notes}</div>
                )}
              </div>
              <button
                onClick={() => handleDelete(log._id)}
                className="text-red-600 text-sm hover:underline"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
