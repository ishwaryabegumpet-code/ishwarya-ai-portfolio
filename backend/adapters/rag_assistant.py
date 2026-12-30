"""
Adapter for RAG_Document_Assistant (https://github.com/ishwaryabegumpet-code/RAG_Document_Assistant).
Preserves the exact chunking (`RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=50)`),
PDF/TXT extraction (`pypdf.PdfReader`), embedding model (`gemini-embedding-001`),
top-k retrieval (`n_results=3`), prompt template, and generation model (`gemini-3.5-flash-lite`).

Vector storage:
- Uses ChromaDB (`document_qa` collection) whenever `chromadb` is installed.
- If `chromadb` is not installed (e.g., memory-constrained free hosting), uses exact
  in-memory cosine similarity over the real `gemini-embedding-001` vectors and reports
  the active vector backend transparently in API responses.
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

EMBED_MODEL = "gemini-embedding-001"     # Exact model from original app.py
GEN_MODEL = "gemini-3.5-flash-lite"      # Exact model from original app.py
CHUNK_SIZE = 500
CHUNK_OVERLAP = 50
TOP_K = 3

_SAMPLE_TXT = (
    Path(__file__).resolve().parent.parent
    / "original_sources"
    / "RAG_Document_Assistant"
    / "sample.txt"
)
_DATA_DIR = Path(__file__).resolve().parent.parent / "data" / "rag_chroma"

try:
    import chromadb  # type: ignore
    HAS_CHROMADB = True
except Exception:
    chromadb = None
    HAS_CHROMADB = False

_MEMORY_DOCS: dict[str, list[dict[str, Any]]] = {}
_CHROMA_CLIENT = None
_CHROMA_COLLECTION = None


def _get_collection():
    global _CHROMA_CLIENT, _CHROMA_COLLECTION
    if not HAS_CHROMADB:
        return None
    if _CHROMA_COLLECTION is None:
        _DATA_DIR.mkdir(parents=True, exist_ok=True)
        _CHROMA_CLIENT = chromadb.PersistentClient(path=str(_DATA_DIR))
        _CHROMA_COLLECTION = _CHROMA_CLIENT.get_or_create_collection(name="document_qa")
    return _CHROMA_COLLECTION


def vector_backend_name() -> str:
    return "ChromaDB (persistent)" if HAS_CHROMADB else "In-memory cosine similarity (chromadb not installed)"


def extract_text_from_bytes(file_bytes: bytes, filename: str) -> str:
    lower = filename.lower()
    if lower.endswith(".pdf"):
        reader = PdfReader(BytesIO(file_bytes))
        text = "\n".join(page.extract_text() or "" for page in reader.pages)
    elif lower.endswith(".txt"):
        text = file_bytes.decode("utf-8", errors="replace")
    else:
        raise ValueError("Only PDF and TXT files are supported.")
    if not text.strip():
        raise ValueError("No readable text found in document.")
    return text


def split_document(text: str) -> list[str]:
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=CHUNK_SIZE,
        chunk_overlap=CHUNK_OVERLAP,
    )
    return splitter.split_text(text)


def _cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)


def _require_client():
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise PermissionError(
            "GEMINI_API_KEY is not configured on the backend server. "
            f"RAG_Document_Assistant requires a Gemini API key for '{EMBED_MODEL}' and '{GEN_MODEL}'."
        )
    from google import genai
    return genai.Client(api_key=api_key)


def _get_embedding(client, text: str, task_type: str) -> list[float]:
    from google.genai import types
    response = client.models.embed_content(
        model=EMBED_MODEL,
        contents=text,
        config=types.EmbedContentConfig(task_type=task_type),
    )
    return response.embeddings[0].values


def index_document(file_bytes: bytes, filename: str) -> dict[str, Any]:
    """Read, chunk, embed, and store document chunks."""
    text = extract_text_from_bytes(file_bytes, filename)
    chunks = split_document(text)
    doc_id = hashlib.sha256(file_bytes).hexdigest()[:16]

    client = _require_client()
    collection = _get_collection()

    if collection is not None:
        collection.delete(where={"doc_id": doc_id})
        for i, chunk in enumerate(chunks):
            emb = _get_embedding(client, chunk, "RETRIEVAL_DOCUMENT")
            collection.add(
                ids=[f"{doc_id}_{i}"],
                documents=[chunk],
                embeddings=[emb],
                metadatas=[{"doc_id": doc_id, "source": filename, "chunk": i}],
            )
    else:
        records = []
        for i, chunk in enumerate(chunks):
            emb = _get_embedding(client, chunk, "RETRIEVAL_DOCUMENT")
            records.append({"chunk": i, "text": chunk, "embedding": emb, "source": filename})
        _MEMORY_DOCS[doc_id] = records

    return {
        "doc_id": doc_id,
        "filename": filename,
        "chunks": len(chunks),
        "characters": len(text),
        "vector_backend": vector_backend_name(),
        "embed_model": EMBED_MODEL,
    }


def ask_document(doc_id: str, question: str) -> dict[str, Any]:
    q = (question or "").strip()
    if not q:
        raise ValueError("Question cannot be empty.")
    if not doc_id:
        raise ValueError("Please upload and index a document first.")

    client = _require_client()
    q_emb = _get_embedding(client, q, "RETRIEVAL_QUERY")
    collection = _get_collection()

    if collection is not None:
        results = collection.query(
            query_embeddings=[q_emb],
            n_results=TOP_K,
            where={"doc_id": doc_id},
        )
        retrieved = results.get("documents", [[]])[0]
    else:
        records = _MEMORY_DOCS.get(doc_id)
        if not records:
            raise LookupError("Document session not found. Please upload and index the document again.")
        scored = sorted(records, key=lambda r: _cosine(q_emb, r["embedding"]), reverse=True)
        retrieved = [r["text"] for r in scored[:TOP_K]]

    if not retrieved:
        raise LookupError("No indexed chunks found for this document. Please upload it again.")

    context = "\n\n".join(retrieved)
    prompt = f"""
    Answer the question using ONLY the context below.

    If the answer is not available in the context,
    clearly say that the document does not contain
    enough information.

    CONTEXT:
    {context}

    QUESTION:
    {q}
    """

    response = client.models.generate_content(model=GEN_MODEL, contents=prompt)
    return {
        "answer": response.text,
        "model": GEN_MODEL,
        "embed_model": EMBED_MODEL,
        "vector_backend": vector_backend_name(),
        "chunks_retrieved": retrieved,
    }


def preview_chunking(file_bytes: bytes, filename: str) -> dict[str, Any]:
    """Run real text extraction & chunking WITHOUT requiring a Gemini API key."""
    text = extract_text_from_bytes(file_bytes, filename)
    chunks = split_document(text)
    return {
        "filename": filename,
        "characters": len(text),
        "chunk_size": CHUNK_SIZE,
        "chunk_overlap": CHUNK_OVERLAP,
        "total_chunks": len(chunks),
        "chunks": chunks[:12],
        "note": "Real pypdf + RecursiveCharacterTextSplitter output (no API key needed). Embedding & Q&A require GEMINI_API_KEY.",
    }


def get_sample_document_bytes() -> tuple[bytes, str]:
    return _SAMPLE_TXT.read_bytes(), _SAMPLE_TXT.name
