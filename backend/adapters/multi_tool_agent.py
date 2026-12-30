"""
Adapter for Multi_Tool_AI_Agent (https://github.com/ishwaryabegumpet-code/Multi_Tool_AI_Agent).
Directly imports `web_search`, `calculator`, and `read_file` from
`original_sources/Multi_Tool_AI_Agent/tools.py`.

Security hardening for web deployment:
- `read_file` is restricted to the repo's `sample.txt` and files uploaded in the
  current sandboxed uploads folder (prevents path traversal to server files / `.env`).
- Full Gemini agent execution uses exact model `gemini-3.5-flash-lite` and
  `maximum_remote_calls=5` from the original `app.py`.
"""

from __future__ import annotations

import importlib.util
import os
from pathlib import Path
from typing import Any

_SRC_DIR = Path(__file__).resolve().parent.parent / "original_sources" / "Multi_Tool_AI_Agent"
_SAMPLE_FILE = (_SRC_DIR / "sample.txt").resolve()
_SANDBOX_DIR = (Path(__file__).resolve().parent.parent / "data" / "agent_uploads").resolve()
_SANDBOX_DIR.mkdir(parents=True, exist_ok=True)

MODEL_NAME = "gemini-3.5-flash-lite"  # Exact model from original app.py


def _load_original_tools():
    spec = importlib.util.spec_from_file_location("multi_tool_original_tools", _SRC_DIR / "tools.py")
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Could not load tools.py from {_SRC_DIR}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.web_search, mod.calculator, mod.read_file


original_web_search, original_calculator, original_read_file = _load_original_tools()


def list_authorized_files() -> list[str]:
    files = [_SAMPLE_FILE.name]
    for p in sorted(_SANDBOX_DIR.iterdir()):
        if p.is_file() and p.suffix.lower() in {".txt", ".md", ".csv"}:
            files.append(p.name)
    return files


def save_uploaded_file(filename: str, content_bytes: bytes) -> str:
    safe_name = Path(filename).name.replace(" ", "_")
    suffix = Path(safe_name).suffix.lower()
    if suffix not in {".txt", ".md", ".csv"}:
        raise ValueError("Only TXT, MD, and CSV files are allowed.")
    if len(content_bytes) > 1_000_000:
        raise ValueError("File is too large (max 1 MB).")
    dest = (_SANDBOX_DIR / safe_name).resolve()
    if dest.parent != _SANDBOX_DIR:
        raise ValueError("Invalid filename.")
    dest.write_bytes(content_bytes)
    return safe_name


def sandboxed_read_file(file_path: str) -> str:
    """Read an authorized TXT, MD or CSV file from the agent sandbox or sample.txt."""
    requested = Path(file_path or "").name
    if not requested:
        return "Please specify a valid filename (for example: sample.txt)."

    candidate_sample = _SAMPLE_FILE if requested == _SAMPLE_FILE.name else None
    candidate_upload = (_SANDBOX_DIR / requested).resolve()

    if candidate_sample and candidate_sample.is_file():
        return original_read_file(str(candidate_sample))
    if candidate_upload.parent == _SANDBOX_DIR and candidate_upload.is_file():
        return original_read_file(str(candidate_upload))

    available = ", ".join(list_authorized_files())
    return f"Access denied or file not found. Authorized files: {available}"


def run_calculator(expression: str) -> dict[str, Any]:
    expr = (expression or "").strip()
    if not expr:
        raise ValueError("Expression cannot be empty.")
    result = original_calculator(expr)
    return {"tool": "calculator", "expression": expr, "result": result}


def run_web_search(query: str) -> dict[str, Any]:
    q = (query or "").strip()
    if not q:
        raise ValueError("Search query cannot be empty.")
    result = original_web_search(q)
    return {"tool": "web_search", "query": q, "result": result}


def run_agent(question: str) -> dict[str, Any]:
    """Run the original Multi_Tool_AI_Agent with Gemini automatic function calling."""
    q = (question or "").strip()
    if not q:
        raise ValueError("Question cannot be empty.")

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise PermissionError(
            "GEMINI_API_KEY is not configured on the backend server. "
            f"The full autonomous agent requires a Gemini API key (model '{MODEL_NAME}'). "
            "You can still execute the original Calculator, Web Search, and File Reader tools directly below."
        )

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    tool_trace: list[dict[str, str]] = []

    def web_search(query: str) -> str:
        """Search the internet for information about a given query."""
        out = original_web_search(query)
        tool_trace.append({"tool": "web_search", "input": query, "output_preview": out[:400]})
        return out

    def calculator(expression: str) -> str:
        """Calculate a mathematical expression."""
        out = original_calculator(expression)
        tool_trace.append({"tool": "calculator", "input": expression, "output_preview": out})
        return out

    def read_file(file_path: str) -> str:
        """Read an authorized local TXT, MD or CSV file."""
        out = sandboxed_read_file(file_path)
        tool_trace.append({"tool": "read_file", "input": file_path, "output_preview": out[:400]})
        return out

    chat = client.chats.create(
        model=MODEL_NAME,
        config=types.GenerateContentConfig(
            tools=[web_search, calculator, read_file],
            automatic_function_calling=types.AutomaticFunctionCallingConfig(
                maximum_remote_calls=5
            ),
        ),
    )

    response = chat.send_message(q)
    return {
        "model": MODEL_NAME,
        "answer": response.text,
        "tools_called": tool_trace,
        "authorized_files": list_authorized_files(),
    }
