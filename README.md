# MediMind

An AI-powered health assistant built with the MERN stack and a Python ML microservice. Users can log symptoms, get a possible-disease prediction from a Random Forest classifier, ask medical questions answered by a RAG pipeline over a curated knowledge base, and generate doctor-ready summaries of their symptom history.

> **Disclaimer:** Educational project only. Not medical advice. The classifier is trained on a small dataset and the knowledge base is curated public information.

---

## What it does

- **Symptom-based disease prediction** — user picks symptoms from a checklist, model returns the most likely conditions with confidence scores and feature-importance explanations
- **Medical Q&A** — natural-language questions answered by an LLM grounded in a vetted medical knowledge base, so responses cite actual source passages instead of hallucinating
- **Symptom log summarization** — past entries condensed into a structured brief the user can show a doctor
- **User accounts and history** — JWT auth, persistent logs in MongoDB

---

## Tech stack

**Frontend:** React, Vite, Tailwind CSS
**Backend:** Node.js, Express, MongoDB (Mongoose), JWT
**ML service:** Python, FastAPI, scikit-learn, sentence-transformers, FAISS, OpenAI API

The ML service is a separate Python process because scikit-learn, sentence-transformers, and FAISS don't have first-class Node equivalents. Express handles auth, user data, and CRUD; FastAPI handles the ML inference. They communicate over HTTP.

---

## Architecture

```
React (Vite + Tailwind)
        │
        │  REST + JWT
        ▼
Express + Node.js  ───────►  MongoDB
        │
        │  HTTP
        ▼
FastAPI (Python)
  /predict     → Random Forest classifier
  /ask         → RAG pipeline (embeddings + FAISS + LLM)
  /summarize   → LLM-based summarization
```

---

## Folder structure

```
medimind/
├── backend/              # Express API
│   ├── config/db.js
│   ├── controllers/
│   ├── middleware/       # JWT auth
│   ├── models/           # User, SymptomLog
│   ├── routes/
│   └── server.js
│
├── frontend/             # React + Vite
│   └── src/
│       ├── components/
│       ├── pages/        # Login, Register, Dashboard, Predict, Chat
│       ├── context/      # AuthContext
│       └── services/     # axios client
│
├── ml_service/           # FastAPI ML server
│   ├── app.py            # 3 endpoints
│   ├── train_rf.py       # trains and saves the classifier
│   ├── build_rag.py      # builds the FAISS index
│   ├── data/
│   │   ├── symptoms.csv
│   │   └── medical_kb.txt
│   └── requirements.txt
│
└── README.md
```

---

## Setup

Requires Node 18+, Python 3.10+, MongoDB (local or Atlas), and an OpenAI API key.

### Backend

```bash
cd backend
npm install
cp .env.example .env       # then fill in MONGO_URI and JWT_SECRET
npm run dev
```

`.env`:
```
PORT=5000
MONGO_URI=mongodb://localhost:27017/medimind
JWT_SECRET=your_secret_here
ML_SERVICE_URL=http://localhost:8000
```

### ML service

```bash
cd ml_service
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt

python train_rf.py                # one-time: trains and saves RF model
python build_rag.py               # one-time: builds FAISS index

uvicorn app:app --reload --port 8000
```

`ml_service/.env`:
```
OPENAI_API_KEY=sk-...
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

---

## API endpoints

**Backend (Express, `:5000`)**
- `POST /api/auth/register` — create user
- `POST /api/auth/login` — returns JWT
- `GET  /api/logs` — fetch symptom logs
- `POST /api/logs` — add log
- `POST /api/predict` — proxy to ML service
- `POST /api/ask` — proxy to ML service
- `POST /api/summarize` — proxy to ML service

**ML service (FastAPI, `:8000`)**
- `POST /predict` — body `{symptoms: [...]}` → `{disease, confidence, top_features}`
- `POST /ask` — body `{question}` → `{answer, sources}`
- `POST /summarize` — body `{logs: [...]}` → `{summary}`

---

## Possible improvements

- Switch from the synthetic dataset to a real one with proper access (e.g., MIMIC-III)
- Stream LLM responses via SSE instead of waiting for the full response
- Cache repeated RAG queries
- Docker Compose setup for all three services
- Retrain RF periodically using user-confirmed outcomes

---

## License

MIT
