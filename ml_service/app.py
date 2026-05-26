"""
app.py — FastAPI ML microservice
=================================

Exposes three endpoints, each backed by a different AI/ML technique:

  POST /predict    →  Random Forest disease prediction from symptoms
  POST /ask        →  RAG: embedding search + LLM grounded answer
  POST /summarize  →  Pure LLM generation: doctor-ready summary of symptom logs

Run:
    uvicorn app:app --reload --port 8000
"""

import os
import pickle
from typing import List, Optional

import faiss
import joblib
import numpy as np
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer
from openai import OpenAI

load_dotenv()

HERE = os.path.dirname(os.path.abspath(__file__))
RF_PATH = os.path.join(HERE, "rf_model.pkl")
INDEX_PATH = os.path.join(HERE, "vectorstore", "index.faiss")
CHUNKS_PATH = os.path.join(HERE, "vectorstore", "chunks.pkl")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

# ---------------------------------------------------------------------------
# Load artifacts at startup (single load, reused across requests)
# ---------------------------------------------------------------------------
print("🔄 Loading Random Forest model...")
rf_bundle = joblib.load(RF_PATH)
rf_model = rf_bundle["model"]
rf_features = rf_bundle["feature_cols"]
rf_classes = rf_bundle["classes"]
print(f"   ✓ RF model loaded — {len(rf_features)} features, {len(rf_classes)} classes")

print("🔄 Loading RAG embedder + FAISS index...")
embedder = SentenceTransformer("all-MiniLM-L6-v2")
faiss_index = faiss.read_index(INDEX_PATH)
with open(CHUNKS_PATH, "rb") as f:
    kb_chunks = pickle.load(f)        # list of (title, body) tuples
print(f"   ✓ RAG ready — {faiss_index.ntotal} chunks indexed")

# OpenAI client — used for both RAG answer generation and summarization
openai_client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------
app = FastAPI(title="MediMind ML Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "service": "medimind-ml",
        "endpoints": ["/predict", "/ask", "/summarize"],
        "rf_features": rf_features,
        "rf_classes": rf_classes,
    }


# =========================================================================
# 1. RANDOM FOREST — /predict
# =========================================================================
class PredictRequest(BaseModel):
    symptoms: List[str]    # e.g. ["fever", "cough", "fatigue"]


class PredictResponse(BaseModel):
    prediction: str
    confidence: float
    top_3: List[dict]                     # alternative diagnoses with probs
    feature_importance: List[dict]        # top features the model cares about


@app.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest):
    """Build a multi-hot vector from the symptom list, predict, return probs."""
    # 1. Encode user symptoms as the binary feature vector the RF was trained on
    symptom_set = {s.lower().strip().replace(" ", "_") for s in req.symptoms}
    x = np.array([[1 if feat in symptom_set else 0 for feat in rf_features]])

    if x.sum() == 0:
        raise HTTPException(400, "None of the provided symptoms match known features")

    # 2. Predict + get class probabilities
    probs = rf_model.predict_proba(x)[0]
    top_idx = int(np.argmax(probs))
    prediction = str(rf_classes[top_idx])
    confidence = float(probs[top_idx])

    # 3. Top-3 alternative diagnoses (transparency for the user)
    sorted_probs = sorted(
        zip(rf_classes, probs), key=lambda t: t[1], reverse=True
    )[:3]
    top_3 = [{"disease": str(c), "probability": float(p)} for c, p in sorted_probs]

    # 4. Feature importance (global, model-level — useful explanation)
    importances = sorted(
        zip(rf_features, rf_model.feature_importances_),
        key=lambda t: t[1],
        reverse=True,
    )[:5]
    feature_importance = [
        {"feature": f, "importance": float(i)} for f, i in importances
    ]

    return PredictResponse(
        prediction=prediction,
        confidence=confidence,
        top_3=top_3,
        feature_importance=feature_importance,
    )


# =========================================================================
# 2. RAG — /ask
# =========================================================================
class AskRequest(BaseModel):
    question: str
    top_k: Optional[int] = 3


class AskResponse(BaseModel):
    answer: str
    sources: List[dict]      # the chunks that informed the answer


@app.post("/ask", response_model=AskResponse)
def ask(req: AskRequest):
    """RAG: embed the question, retrieve top-k chunks, prompt the LLM with them as context."""
    # --- 1. Embed the question (same model used at index time) ---
    q_emb = embedder.encode(
        [req.question], convert_to_numpy=True, normalize_embeddings=True
    ).astype("float32")

    # --- 2. FAISS similarity search ---
    scores, idxs = faiss_index.search(q_emb, req.top_k)
    retrieved = []
    for score, idx in zip(scores[0], idxs[0]):
        if idx < 0:
            continue
        title, body = kb_chunks[idx]
        retrieved.append(
            {"title": title, "body": body, "score": float(score)}
        )

    if not retrieved:
        return AskResponse(answer="No relevant context found.", sources=[])

    # --- 3. Build the prompt: instruct the LLM to use ONLY the retrieved context ---
    context_block = "\n\n".join(
        f"[{r['title']}]\n{r['body']}" for r in retrieved
    )
    system_prompt = (
        "You are a careful medical information assistant. "
        "Answer the user's question using ONLY the information in the provided context. "
        "If the context does not contain the answer, say so plainly. "
        "Always remind the user this is general information, not a diagnosis. "
        "Keep answers under 150 words."
    )
    user_prompt = f"Context:\n{context_block}\n\nQuestion: {req.question}"

    # --- 4. Generate ---
    try:
        completion = openai_client.chat.completions.create(
            model=OPENAI_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.2,    # low — we want grounded, consistent answers
        )
        answer = completion.choices[0].message.content.strip()
    except Exception as e:
        raise HTTPException(500, f"LLM error: {e}")

    return AskResponse(answer=answer, sources=retrieved)


# =========================================================================
# 3. PURE LLM — /summarize
# =========================================================================
class LogEntry(BaseModel):
    date: Optional[str] = None
    symptoms: List[str]
    notes: Optional[str] = ""
    prediction: Optional[str] = None


class SummarizeRequest(BaseModel):
    logs: List[LogEntry]


class SummarizeResponse(BaseModel):
    summary: str


@app.post("/summarize", response_model=SummarizeResponse)
def summarize(req: SummarizeRequest):
    """Use the LLM to turn a list of symptom logs into a doctor-ready paragraph."""
    if not req.logs:
        return SummarizeResponse(summary="No logs to summarize.")

    bulleted = "\n".join(
        f"- {l.date or 'unknown date'}: symptoms = {', '.join(l.symptoms)}; "
        f"notes = {l.notes or 'none'}; "
        f"model_guess = {l.prediction or 'n/a'}"
        for l in req.logs
    )

    system_prompt = (
        "You are a medical summarization assistant. Given a list of a patient's "
        "self-reported symptom logs, produce a concise (under 120 words) summary "
        "in clinical-but-plain language that a doctor could quickly read. "
        "Mention recurring symptoms, any patterns over time, and end with one "
        "sentence noting this is patient-reported and not a diagnosis."
    )
    user_prompt = f"Patient symptom logs (most recent first):\n{bulleted}"

    try:
        completion = openai_client.chat.completions.create(
            model=OPENAI_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.3,
        )
        summary = completion.choices[0].message.content.strip()
    except Exception as e:
        raise HTTPException(500, f"LLM error: {e}")

    return SummarizeResponse(summary=summary)
