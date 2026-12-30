"""
Unified Portfolio Backend — Real execution server for Ishwarya Begumpet's repositories.

Serves:
  GET  /api/health                  -> Live backend status & exact API key / library availability
  POST /api/nexora/summarize        -> Original nexora-ai PDF extractive summarizer (NO API key needed)
  POST /api/extractor/extract       -> Original LLM_JSON_Extractor (requires GEMINI_API_KEY)
  POST /api/rag/preview             -> Real pypdf + RecursiveCharacterTextSplitter chunking (NO API key needed)
  POST /api/rag/index               -> Original RAG_Document_Assistant embedding & indexing (requires GEMINI_API_KEY)
  POST /api/rag/ask                 -> Original RAG_Document_Assistant retrieval & Q&A (requires GEMINI_API_KEY)
  GET  /api/rag/sample              -> Returns the repo's real sample.txt text
  GET  /api/agent/files             -> Lists authorized sandboxed files for read_file tool
  POST /api/agent/upload            -> Uploads a TXT/MD/CSV file into the sandbox for read_file tool
  POST /api/agent/tool/calculator   -> Directly executes original Multi_Tool_AI_Agent calculator (NO API key needed)
  POST /api/agent/tool/search       -> Directly executes original Multi_Tool_AI_Agent web_search (NO API key needed)
  POST /api/agent/tool/read_file    -> Directly executes sandboxed read_file tool (NO API key needed)
  POST /api/agent/run               -> Full Gemini automatic function-calling agent (requires GEMINI_API_KEY)
  POST /api/chatbot/upload          -> Original Streamlit_AI_Chatbot PDF indexer (requires GEMINI_API_KEY)
  POST /api/chatbot/chat            -> Original Streamlit_AI_Chatbot chat / PDF RAG (requires GEMINI_API_KEY)
  POST /api/briefready/analyze      -> Original BriefReady Gemini JSON brief generator (requires GEMINI_API_KEY)

Security:
  - Never exposes API keys or secrets.
  - Reads GEMINI_API_KEY exclusively from server environment variables.
  - Max upload size: 10 MB.
"""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

# Load .env from repo root or backend dir if present (never committed)
_ROOT = Path(__file__).resolve().parent.parent
_FRONTEND_DIR = _ROOT / "frontend"
_SERVE_FRONTEND = os.getenv("SERVE_FRONTEND", "0").strip().lower() in {"1", "true", "yes"}
load_dotenv(_ROOT / ".env")
load_dotenv(Path(__file__).resolve().parent / ".env")

from adapters import (
    briefready,
    llm_json_extractor,
    multi_tool_agent,
    nexora_pdf,
    rag_assistant,
    streamlit_chatbot,
)

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024  # 10 MB

raw_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:8080,http://127.0.0.1:8080,http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173",
)
allowed_origins = [o.strip() for o in raw_origins.split(",") if o.strip()]
CORS(app, resources={r"/api/*": {"origins": allowed_origins}})


@app.after_request
def _add_pna_header(response):
    if request.headers.get("Access-Control-Request-Private-Network") == "true":
        response.headers["Access-Control-Allow-Private-Network"] = "true"
    return response


def _has_gemini_key() -> bool:
    return bool(os.getenv("GEMINI_API_KEY", "").strip())


def _error(message: str, status: int = 400, code: str | None = None):
    payload: dict = {"error": message}
    if code:
        payload["code"] = code
    return jsonify(payload), status


@app.route("/api/health", methods=["GET"])
def health():
    gemini_ready = _has_gemini_key()
    return jsonify(
        {
            "status": "ok",
            "service": "ishwarya-portfolio-backend",
            "gemini_configured": gemini_ready,
            "chromadb_installed": rag_assistant.HAS_CHROMADB,
            "vector_backend": rag_assistant.vector_backend_name(),
            "projects": {
                "nexora-ai": {
                    "live": True,
                    "requires_api_key": False,
                    "note": "Extractive PDF summarization via original Backend/app.py",
                },
                "landsure-digitize": {
                    "live": True,
                    "mode": "client_side_ocr",
                    "requires_api_key": False,
                    "note": "Browser-based English image OCR (tesseract.js) + regex field extraction; full Supabase platform pending",
                },
                "LLM_JSON_Extractor": {
                    "live": gemini_ready,
                    "requires_api_key": True,
                    "model": llm_json_extractor.MODEL_NAME,
                },
                "RAG_Document_Assistant": {
                    "live": gemini_ready,
                    "preview_live": True,
                    "requires_api_key": True,
                    "models": [rag_assistant.EMBED_MODEL, rag_assistant.GEN_MODEL],
                },
                "Multi_Tool_AI_Agent": {
                    "live": gemini_ready,
                    "direct_tools_live": True,
                    "requires_api_key": True,
                    "model": multi_tool_agent.MODEL_NAME,
                },
                "Streamlit_AI_Chatbot": {
                    "live": gemini_ready,
                    "requires_api_key": True,
                    "models": [streamlit_chatbot.MODEL, streamlit_chatbot.EMBED_MODEL],
                },
                "BriefReady": {
                    "live": gemini_ready,
                    "requires_api_key": True,
                    "model": os.getenv("GEMINI_MODEL", briefready.DEFAULT_GEMINI_MODEL),
                },
            },
        }
    )


# ------------------------------------------------------------------
# 1. Nexora AI — Real PDF Extractive Summarizer (No API key needed)
# ------------------------------------------------------------------
@app.route("/api/nexora/summarize", methods=["POST"])
def nexora_summarize():
    if "pdf" not in request.files:
        return _error("No PDF file received (expected form field 'pdf').", 400)
    f = request.files["pdf"]
    if not f.filename or not f.filename.lower().endswith(".pdf"):
        return _error("Please upload a valid .pdf file.", 400)
    max_sentences = request.form.get("max_sentences", 5)
    try:
        data = nexora_pdf.summarize_pdf_bytes(f.read(), f.filename, int(max_sentences))
        return jsonify(data)
    except ValueError as e:
        return _error(str(e), 400)
    except Exception as e:
        app.logger.exception("Nexora summarization failed")
        return _error(f"PDF processing error: {e}", 500)


# ------------------------------------------------------------------
# 2. LLM JSON Extractor
# ------------------------------------------------------------------
@app.route("/api/extractor/extract", methods=["POST"])
def extractor_extract():
    body = request.get_json(silent=True) or {}
    doc_type = body.get("document_type", "")
    doc_text = body.get("document_text", "")
    try:
        return jsonify(llm_json_extractor.extract_information(doc_type, doc_text))
    except PermissionError as e:
        return _error(str(e), 503, "API_KEY_MISSING")
    except ValueError as e:
        return _error(str(e), 400)
    except Exception as e:
        app.logger.exception("LLM JSON extraction failed")
        return _error(f"Extraction failed: {e}", 502)


# ------------------------------------------------------------------
# 3. RAG Document Assistant
# ------------------------------------------------------------------
@app.route("/api/rag/sample", methods=["GET"])
def rag_sample():
    content, name = rag_assistant.get_sample_document_bytes()
    return jsonify({"filename": name, "content": content.decode("utf-8")})


@app.route("/api/rag/preview", methods=["POST"])
def rag_preview():
    if "file" in request.files:
        f = request.files["file"]
        raw = f.read()
        filename = f.filename or "document.txt"
    else:
        body = request.get_json(silent=True) or {}
        text = body.get("text", "")
        filename = body.get("filename", "pasted.txt")
        if not text.strip():
            return _error("Upload a PDF/TXT file or provide text.", 400)
        raw = text.encode("utf-8")
    try:
        return jsonify(rag_assistant.preview_chunking(raw, filename))
    except ValueError as e:
        return _error(str(e), 400)
    except Exception as e:
        app.logger.exception("RAG chunk preview failed")
        return _error(f"Chunking error: {e}", 500)


@app.route("/api/rag/index", methods=["POST"])
def rag_index():
    if "file" not in request.files:
        return _error("Please upload a PDF or TXT file (field 'file').", 400)
    f = request.files["file"]
    try:
        return jsonify(rag_assistant.index_document(f.read(), f.filename or "document.txt"))
    except PermissionError as e:
        return _error(str(e), 503, "API_KEY_MISSING")
    except ValueError as e:
        return _error(str(e), 400)
    except Exception as e:
        app.logger.exception("RAG indexing failed")
        return _error(f"Indexing failed: {e}", 502)


@app.route("/api/rag/ask", methods=["POST"])
def rag_ask():
    body = request.get_json(silent=True) or {}
    try:
        return jsonify(rag_assistant.ask_document(body.get("doc_id", ""), body.get("question", "")))
    except PermissionError as e:
        return _error(str(e), 503, "API_KEY_MISSING")
    except LookupError as e:
        return _error(str(e), 404)
    except ValueError as e:
        return _error(str(e), 400)
    except Exception as e:
        app.logger.exception("RAG answer failed")
        return _error(f"Question answering failed: {e}", 502)


# ------------------------------------------------------------------
# 4. Multi-Tool AI Agent (direct tools work WITHOUT API key!)
# ------------------------------------------------------------------
@app.route("/api/agent/files", methods=["GET"])
def agent_files():
    return jsonify({"files": multi_tool_agent.list_authorized_files()})


@app.route("/api/agent/upload", methods=["POST"])
def agent_upload():
    if "file" not in request.files:
        return _error("Please upload a TXT, MD, or CSV file.", 400)
    f = request.files["file"]
    try:
        saved = multi_tool_agent.save_uploaded_file(f.filename or "upload.txt", f.read())
        return jsonify({"filename": saved, "files": multi_tool_agent.list_authorized_files()})
    except ValueError as e:
        return _error(str(e), 400)
    except Exception as e:
        app.logger.exception("Agent file upload failed")
        return _error(f"Upload failed: {e}", 500)


@app.route("/api/agent/tool/calculator", methods=["POST"])
def agent_tool_calculator():
    body = request.get_json(silent=True) or {}
    try:
        return jsonify(multi_tool_agent.run_calculator(body.get("expression", "")))
    except Exception as e:
        return _error(f"Calculator error: {e}", 400)


@app.route("/api/agent/tool/search", methods=["POST"])
def agent_tool_search():
    body = request.get_json(silent=True) or {}
    try:
        return jsonify(multi_tool_agent.run_web_search(body.get("query", "")))
    except Exception as e:
        app.logger.exception("Web search tool failed")
        return _error(f"Web search failed: {e}", 502)


@app.route("/api/agent/tool/read_file", methods=["POST"])
def agent_tool_read_file():
    body = request.get_json(silent=True) or {}
    filename = body.get("file_path", "")
    content = multi_tool_agent.sandboxed_read_file(filename)
    return jsonify({"tool": "read_file", "file_path": filename, "result": content})


@app.route("/api/agent/run", methods=["POST"])
def agent_run():
    body = request.get_json(silent=True) or {}
    try:
        return jsonify(multi_tool_agent.run_agent(body.get("question", "")))
    except PermissionError as e:
        return _error(str(e), 503, "API_KEY_MISSING")
    except ValueError as e:
        return _error(str(e), 400)
    except Exception as e:
        app.logger.exception("Agent run failed")
        return _error(f"Agent execution failed: {e}", 502)


# ------------------------------------------------------------------
# 5. Streamlit AI Chatbot
# ------------------------------------------------------------------
@app.route("/api/chatbot/upload", methods=["POST"])
def chatbot_upload():
    if "file" not in request.files:
        return _error("Please upload a PDF file.", 400)
    f = request.files["file"]
    try:
        return jsonify(streamlit_chatbot.upload_pdf_for_chat(f.read(), f.filename or "document.pdf"))
    except PermissionError as e:
        return _error(str(e), 503, "API_KEY_MISSING")
    except ValueError as e:
        return _error(str(e), 400)
    except Exception as e:
        app.logger.exception("Chatbot PDF upload failed")
        return _error(f"PDF processing failed: {e}", 502)


@app.route("/api/chatbot/chat", methods=["POST"])
def chatbot_chat():
    body = request.get_json(silent=True) or {}
    try:
        return jsonify(
            streamlit_chatbot.chat_message(
                body.get("question", ""),
                body.get("document_id") or None,
            )
        )
    except PermissionError as e:
        return _error(str(e), 503, "API_KEY_MISSING")
    except LookupError as e:
        return _error(str(e), 404)
    except ValueError as e:
        return _error(str(e), 400)
    except Exception as e:
        app.logger.exception("Chatbot generation failed")
        return _error(f"AI error: {e}", 502)


# ------------------------------------------------------------------
# 6. BriefReady
# ------------------------------------------------------------------
@app.route("/api/briefready/analyze", methods=["POST"])
def briefready_analyze():
    body = request.get_json(silent=True) or {}
    try:
        return jsonify(briefready.analyze_project_request(body.get("request", "")))
    except PermissionError as e:
        return _error(str(e), 503, "API_KEY_MISSING")
    except ValueError as e:
        return _error(str(e), 400)
    except Exception as e:
        app.logger.exception("BriefReady analysis failed")
        return _error(f"Gemini request failed: {e}", 502)


@app.errorhandler(413)
def too_large(_):
    return _error("Uploaded file exceeds the 10 MB limit.", 413)


@app.route("/", methods=["GET"])
def root():
    if _SERVE_FRONTEND and (_FRONTEND_DIR / "index.html").is_file():
        return send_from_directory(str(_FRONTEND_DIR), "index.html")
    return jsonify(
        {
            "service": "Ishwarya Begumpet — Portfolio Backend API",
            "health": "/api/health",
            "note": "Frontend is hosted separately as a static site (GitHub Pages / local server).",
        }
    )


@app.route("/<path:asset_path>", methods=["GET"])
def frontend_assets(asset_path: str):
    if not _SERVE_FRONTEND or asset_path.startswith("api/"):
        return _error("Not found.", 404)
    target = (_FRONTEND_DIR / asset_path).resolve()
    if _FRONTEND_DIR.resolve() not in target.parents and target != _FRONTEND_DIR.resolve():
        return _error("Forbidden.", 403)
    if target.is_file():
        return send_from_directory(str(_FRONTEND_DIR), asset_path)
    return _error("Not found.", 404)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=False)
