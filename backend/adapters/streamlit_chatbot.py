"""
Adapter for Streamlit_AI_Chatbot (https://github.com/ishwaryabegumpet-code/Streamlit_AI_Chatbot).
Preserves the exact logic from `app.py`:
- Models: `gemini-3.5-flash-lite` (generation), `gemini-embedding-001` (embeddings)
- Normal chat mode OR PDF RAG mode (SHA-256 doc_id, chunk_size=500, chunk_overlap=50, top 3 chunks)
"""

from __future__ import annotations

import hashlib
import math
import os
from io import BytesIO
from pathlib import Path
from typing import Any

from langchain_text_splitters import RecursiveCharacterTextSplitter
from pypdf import PdfReader

MODEL = "gemini-3.5-flash-lite"        # Exact model from original app.py
EMBED_MODEL = "gemini-embedding-001"   # Exact model from original app.py

_DATA_DIR = Path(__file__).resolve().parent.parent / "data" / "chatbot_chroma"

try:
    import chromadb  # type: ignore
    HAS_CHROMADB = True
except Exception:
    chromadb = None
    HAS_CHROMADB = False

_MEMORY_STORE: dict[str, list[dict[str, Any]]] = {}
_CHROMA_CLIENT = None
_CHROMA_COLLECTION = None


def _get_collection():
    global _CHROMA_CLIENT, _CHROMA_COLLECTION
    if not HAS_CHROMADB:
        return None
    if _CHROMA_COLLECTION is None:
        _DATA_DIR.mkdir(parents=True, exist_ok=True)
        _CHROMA_CLIENT = chromadb.PersistentClient(path=str(_DATA_DIR))
        _CHROMA_COLLECTION = _CHROMA_CLIENT.get_or_create_collection(name="documents")
    return _CHROMA_COLLECTION


def _cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if (na and nb) else 0.0


def _require_client():
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise PermissionError(
            "GEMINI_API_KEY is not configured on the backend server. "
            f"Streamlit_AI_Chatbot requires a Gemini API key for '{MODEL}' and '{EMBED_MODEL}'."
        )
    from google import genai
    return genai.Client(api_key=api_key)


def _get_embedding(client, text: str, task_type: str) -> list[float]:
    from google.genai import types
    res = client.models.embed_content(
        model=EMBED_MODEL,
        contents=text,
        config=types.EmbedContentConfig(task_type=task_type),
    )
    return res.embeddings[0].values


def upload_pdf_for_chat(file_bytes: bytes, filename: str) -> dict[str, Any]:
    if not filename.lower().endswith(".pdf"):
        raise ValueError("Please upload a PDF file.")
    reader = PdfReader(BytesIO(file_bytes))
    text = "\n".join((page.extract_text() or "") for page in reader.pages)
    if not text.strip():
        raise ValueError("The PDF contains no readable text.")

    file_hash = hashlib.sha256(file_bytes).hexdigest()
    splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=50)
    chunks = splitter.split_text(text)

    client = _require_client()
    collection = _get_collection()

    if collection is not None:
        collection.delete(where={"document_id": file_hash})
        for i, chunk in enumerate(chunks):
            emb = _get_embedding(client, chunk, "RETRIEVAL_DOCUMENT")
            collection.add(
                ids=[f"{file_hash}_{i}"],
                documents=[chunk],
                embeddings=[emb],
                metadatas=[{"document_id": file_hash, "filename": filename}],
            )
    else:
        _MEMORY_STORE[file_hash] = [
            {"text": chunk, "embedding": _get_embedding(client, chunk, "RETRIEVAL_DOCUMENT")}
            for chunk in chunks
        ]

    return {
        "document_id": file_hash,
        "document_name": filename,
        "total_chunks": len(chunks),
        "vector_backend": "ChromaDB (persistent)" if HAS_CHROMADB else "In-memory cosine similarity",
    }


def chat_message(question: str, document_id: str | None = None) -> dict[str, Any]:
    q = (question or "").strip()
    if not q:
        raise ValueError("Please enter a message.")

    client = _require_client()
    mode = "chat"
    retrieved_chunks: list[str] = []

    if document_id:
        mode = "pdf_rag"
        q_emb = _get_embedding(client, q, "RETRIEVAL_QUERY")
        collection = _get_collection()
        if collection is not None:
            results = collection.query(
                query_embeddings=[q_emb],
                n_results=3,
                where={"document_id": document_id},
            )
            retrieved_chunks = results.get("documents", [[]])[0]
        else:
            records = _MEMORY_STORE.get(document_id)
            if not records:
                raise LookupError("Active PDF not found in server memory. Please upload the PDF again.")
            scored = sorted(records, key=lambda r: _cosine(q_emb, r["embedding"]), reverse=True)
            retrieved_chunks = [r["text"] for r in scored[:3]]

        context = "\n\n".join(retrieved_chunks)
        prompt = f"""
        You are a helpful document assistant.

        Answer using the provided document context.

        If the answer is not present in the
        context, clearly say so.

        DOCUMENT CONTEXT:
        {context}

        USER QUESTION:
        {q}
        """
    else:
        prompt = q

    response = client.models.generate_content(model=MODEL, contents=prompt)
    return {
        "mode": mode,
        "model": MODEL,
        "answer": response.text,
        "chunks_retrieved": retrieved_chunks,
    }
