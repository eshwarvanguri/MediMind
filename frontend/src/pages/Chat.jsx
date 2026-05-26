// pages/Chat.jsx
import { useState } from 'react';
import api from '../services/api';

export default function Chat() {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState([]); // {q, a, sources}
  const [loading, setLoading] = useState(false);

  const ask = async () => {
    if (!question.trim()) return;
    const q = question;
    setQuestion('');
    setLoading(true);
    try {
      const { data } = await api.post('/ai/ask', { question: q });
      setHistory((h) => [
        ...h,
        { q, a: data.answer, sources: data.sources || [] },
      ]);
    } catch (e) {
      setHistory((h) => [
        ...h,
        {
          q,
          a: 'Error: ' + (e.response?.data?.message || e.message),
          sources: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Ask the medical assistant (RAG)</h1>
      <p className="text-sm text-slate-600">
        Questions are answered using a vetted knowledge base. The retrieved sources
        are shown below each answer for transparency.
      </p>

      <div className="space-y-4">
        {history.map((h, i) => (
          <div key={i} className="space-y-2">
            <div className="bg-brand-50 border border-brand-100 p-3 rounded">
              <strong>You:</strong> {h.q}
            </div>
            <div className="bg-white border p-3 rounded">
              <strong>Assistant:</strong>
              <p className="mt-1 whitespace-pre-wrap">{h.a}</p>
              {h.sources.length > 0 && (
                <div className="mt-3 pt-3 border-t">
                  <div className="text-xs font-semibold text-slate-500 mb-1">
                    Retrieved sources
                  </div>
                  <ul className="text-xs text-slate-600 space-y-1">
                    {h.sources.map((s, j) => (
                      <li key={j}>
                        <strong>{s.title}</strong> — relevance {s.score.toFixed(2)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white p-4 rounded-lg shadow-sm border">
        <textarea
          rows={2}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. What's the difference between a cold and the flu?"
          className="w-full border rounded px-3 py-2 text-sm"
        />
        <button
          onClick={ask}
          disabled={loading}
          className="mt-2 px-4 py-2 bg-brand-600 text-white rounded hover:bg-brand-700 disabled:opacity-50"
        >
          {loading ? 'Thinking...' : 'Ask'}
        </button>
      </div>
    </div>
  );
}
