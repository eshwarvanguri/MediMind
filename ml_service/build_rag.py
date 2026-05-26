"""
build_rag.py
------------
Builds the FAISS vector index for Retrieval-Augmented Generation.

The RAG pipeline in this project:

    user question
         │
         ▼
   [sentence-transformers]  →  question embedding (384-dim vector)
         │
         ▼
   [FAISS index]            →  top-k most similar chunks from medical_kb.txt
         │
         ▼
   [LLM prompt]             →  "Answer using ONLY this context: <chunks>"
         │
         ▼
   grounded answer to user

Why RAG instead of just prompting the LLM?
  - LLMs hallucinate medical facts confidently.
  - Updating the LLM's knowledge requires retraining; updating the corpus is free.
  - Retrieved chunks give us *citations* — the user can see WHERE the answer came from.

Why sentence-transformers (all-MiniLM-L6-v2)?
  - 384-dim embeddings, small, fast, runs on CPU.
  - Good general semantic similarity quality.
  - Free and local — no API cost for embeddings.

Why FAISS?
  - Industry standard for similarity search.
  - For ~10–10k chunks, IndexFlatL2 is exact, fast, and zero-config.

Run:
    python build_rag.py
Outputs:
    vectorstore/index.faiss
    vectorstore/chunks.pkl
"""

import os
import pickle
import numpy as np
import faiss
from sentence_transformers import SentenceTransformer

HERE = os.path.dirname(os.path.abspath(__file__))
KB_PATH = os.path.join(HERE, "data", "medical_kb.txt")
STORE_DIR = os.path.join(HERE, "vectorstore")
INDEX_PATH = os.path.join(STORE_DIR, "index.faiss")
CHUNKS_PATH = os.path.join(STORE_DIR, "chunks.pkl")

EMBED_MODEL = "all-MiniLM-L6-v2"


def chunk_text(raw: str):
    """Split the KB by markdown ## headers — each section becomes one chunk.
    For larger corpora you'd use a sliding window (e.g. 500-token chunks with
    50-token overlap), but our KB is small and section-oriented so this is cleaner.
    """
    sections = []
    current_title = None
    current_lines = []
    for line in raw.splitlines():
        if line.startswith("## "):
            if current_title is not None:
                sections.append((current_title, "\n".join(current_lines).strip()))
            current_title = line[3:].strip()
            current_lines = []
        else:
            current_lines.append(line)
    if current_title is not None:
        sections.append((current_title, "\n".join(current_lines).strip()))
    # Filter out empty sections
    return [(t, b) for t, b in sections if b]


def main():
    os.makedirs(STORE_DIR, exist_ok=True)

    # --- 1. Load and chunk the knowledge base ---
    with open(KB_PATH, "r", encoding="utf-8") as f:
        raw = f.read()
    chunks = chunk_text(raw)
    print(f"📚 Built {len(chunks)} chunks from KB")

    # --- 2. Load the embedding model ---
    print(f"🔤 Loading embedding model: {EMBED_MODEL}")
    embedder = SentenceTransformer(EMBED_MODEL)

    # --- 3. Embed each chunk's body (title + body for better matching) ---
    texts = [f"{title}. {body}" for title, body in chunks]
    embeddings = embedder.encode(
        texts,
        show_progress_bar=True,
        convert_to_numpy=True,
        normalize_embeddings=True,    # normalized → inner product == cosine similarity
    ).astype("float32")

    # --- 4. Build a FAISS index ---
    # We normalized, so we use inner-product (IP) index → equivalent to cosine similarity.
    dim = embeddings.shape[1]
    index = faiss.IndexFlatIP(dim)
    index.add(embeddings)
    print(f"🧠 FAISS index built: {index.ntotal} vectors, dim={dim}")

    # --- 5. Persist index + chunk metadata ---
    faiss.write_index(index, INDEX_PATH)
    with open(CHUNKS_PATH, "wb") as f:
        pickle.dump(chunks, f)

    print(f"✅ Saved index → {INDEX_PATH}")
    print(f"✅ Saved chunks → {CHUNKS_PATH}")


if __name__ == "__main__":
    main()
