"""
Adapter for BriefReady (https://github.com/ishwaryabegumpet-code/BriefReady).
Imports `SYSTEM_INSTRUCTIONS` and `GEMINI_MODEL` directly from the original
`original_sources/BriefReady/app.py`.

IMPORTANT: Even though the original repository contains a deterministic
`demo_analysis` fallback, this portfolio adapter intentionally does NOT invoke
it silently. When GEMINI_API_KEY is unset, it returns a clear configuration error
so visitors never mistake non-AI fallback output for a real Gemini brief.
"""

from __future__ import annotations

import importlib.util
import json
import os
from pathlib import Path
from typing import Any

import requests

_ORIG_PATH = Path(__file__).resolve().parent.parent / "original_sources" / "BriefReady" / "app.py"


def _load_briefready_config():
    spec = importlib.util.spec_from_file_location("briefready_original_app", _ORIG_PATH)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Could not load original BriefReady module at {_ORIG_PATH}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.SYSTEM_INSTRUCTIONS, mod.GEMINI_MODEL


SYSTEM_INSTRUCTIONS, DEFAULT_GEMINI_MODEL = _load_briefready_config()


def analyze_project_request(raw: str) -> dict[str, Any]:
    """Call Gemini using the exact BriefReady prompt and JSON schema."""
    text = (raw or "").strip()
    if len(text) < 20:
        raise ValueError("Please enter a project request with at least 20 characters.")
    if len(text) > 12000:
        raise ValueError("Please keep the request under 12,000 characters.")

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL

    if not api_key:
        raise PermissionError(
            "GEMINI_API_KEY is not configured on the backend server. "
            f"BriefReady's real AI analysis calls '{model}' and will not run fake/demo fallback output here."
        )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    prompt = SYSTEM_INSTRUCTIONS + "\n\nPROJECT REQUEST:\n" + text
    response = requests.post(
        url,
        params={"key": api_key},
        json={
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
        },
        timeout=45,
    )
    response.raise_for_status()
    data = response.json()
    output_text = data["candidates"][0]["content"]["parts"][0]["text"]
    result = json.loads(output_text)
    result["original_request"] = text
    return {
        "mode": "Gemini AI",
        "model": model,
        "result": result,
    }
