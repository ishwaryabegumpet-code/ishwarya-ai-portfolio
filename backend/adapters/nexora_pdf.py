"""
Adapter for nexora-ai (https://github.com/ishwaryabegumpet-code/nexora-ai).
Directly imports the original `summarize_text` function from
`original_sources/nexora-ai/Backend/app.py` and extracts text via `pypdf.PdfReader`.
No external API key is required.
"""

from __future__ import annotations

import importlib.util
from io import BytesIO
from pathlib import Path
from typing import Any

from pypdf import PdfReader

_ORIG_PATH = Path(__file__).resolve().parent.parent / "original_sources" / "nexora-ai" / "Backend" / "app.py"


def _load_original_summarize():
    spec = importlib.util.spec_from_file_location("nexora_original_app", _ORIG_PATH)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Could not load original Nexora AI module at {_ORIG_PATH}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.summarize_text


_original_summarize_text = _load_original_summarize()


def summarize_pdf_bytes(file_bytes: bytes, filename: str, max_sentences: int = 5) -> dict[str, Any]:
    """Run the exact original Nexora AI PDF extraction and extractive summarization."""
    if not file_bytes:
        raise ValueError("Uploaded PDF file is empty.")

    reader = PdfReader(BytesIO(file_bytes))
    text = ""
    for page in reader.pages:
        page_text = page.extract_text()
        if page_text:
            text += page_text + "\n"

    if not text.strip():
        raise ValueError("Could not extract text from this PDF. It may be scanned/image-only.")

    # Clamp max_sentences safely while defaulting to original value (5)
    safe_max = max(1, min(int(max_sentences), 15))
    summary = _original_summarize_text(text, max_sentences=safe_max)

    return {
        "message": "PDF summarized successfully",
        "filename": filename,
        "pages": len(reader.pages),
        "characters_extracted": len(text.strip()),
        "summary": summary,
        "method": "Original nexora-ai extractive word-frequency summarizer (no LLM / no API key)",
    }
