"""
Adapter for LLM_JSON_Extractor (https://github.com/ishwaryabegumpet-code/LLM_JSON_Extractor).
Preserves the original Pydantic schemas (InvoiceData, ResumeData), prompt builder
(`prompt.py`), and exact Gemini model (`gemini-3.8-flash`).
"""

from __future__ import annotations

import importlib.util
import os
from pathlib import Path
from typing import Any, Optional

from pydantic import BaseModel

_SRC_DIR = Path(__file__).resolve().parent.parent / "original_sources" / "LLM_JSON_Extractor"


def _load_create_prompt():
    spec = importlib.util.spec_from_file_location("llm_json_prompt", _SRC_DIR / "prompt.py")
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Could not load prompt.py from {_SRC_DIR}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.create_prompt


create_prompt = _load_create_prompt()

MODEL_NAME = "gemini-3.8-flash"  # Exact model from original extractor.py


# Exact Pydantic schemas from original LLM_JSON_Extractor/extractor.py
class InvoiceData(BaseModel):
    invoice_number: Optional[str] = None
    customer_name: Optional[str] = None
    amount: Optional[float] = None
    date: Optional[str] = None


class ResumeData(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    skills: list[str] = []
    education: list[str] = []
    experience: list[str] = []


def extract_information(document_type: str, document_text: str) -> dict[str, Any]:
    """Run original LLM_JSON_Extractor logic against the Gemini API."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise PermissionError(
            "GEMINI_API_KEY is not configured on the backend server. "
            "LLM_JSON_Extractor requires a valid Gemini API key to call model "
            f"'{MODEL_NAME}' and will not return simulated JSON."
        )

    doc_type = (document_type or "").lower().strip()
    if doc_type == "invoice":
        schema = InvoiceData
    elif doc_type == "resume":
        schema = ResumeData
    else:
        raise ValueError("Unsupported document type. Choose 'invoice' or 'resume'.")

    if not (document_text or "").strip():
        raise ValueError("Document text cannot be empty.")

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    prompt = create_prompt(doc_type, document_text)

    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=schema,
        ),
    )

    result = schema.model_validate_json(response.text)
    return {
        "document_type": doc_type,
        "model": MODEL_NAME,
        "data": result.model_dump(),
    }
