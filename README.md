# Ishwarya Begumpet — AI & ML Developer Portfolio

A dark, responsive developer portfolio showcasing all **7 actual public GitHub repositories** owned by Ishwarya Begumpet (B.Tech 2nd Year, CSE — AI & ML, DRK Institute of Science and Technology, Hyderabad).

Every interactive project workbench calls **real original repository code** via a Python Flask backend (`backend/`) or real browser-side OCR (`tesseract.js`). There are **no fake demos, no simulated chatbot replies, and no hardcoded outputs**.

## Folder Structure

```text
portfolio/
├── backend/
│   ├── app.py                   # Unified Flask API wrapping real repo logic
│   ├── requirements.txt         # Verified Python dependencies
│   ├── runtime.txt              # Python runtime pin for Render
│   ├── adapters/                # Thin HTTP adapters preserving original code & model names
│   └── original_sources/        # Clean copies of the original Python repo files (no .git, no .env)
├── frontend/
│   ├── index.html               # Semantic portfolio markup (GitHub Pages ready)
│   ├── css/style.css            # Vanilla CSS dark editorial design system
│   ├── js/
│   │   ├── config.js            # Runtime API URL config (localhost locally, Render in prod)
│   │   ├── projects-data.js     # Factual metadata for all 7 repos
│   │   ├── landsure-ocr.js      # Browser Tesseract.js OCR + regex parser from landsure-digitize
│   │   ├── workbench.js         # Live execution interfaces connected to backend & OCR
│   │   └── main.js              # Search, filters, health checks, modals, resume detection
│   ├── assets/hero-sculpture.jpg
│   └── public/                  # Drop `FINAL RESUME.pdf` here
├── .env.example                 # Placeholder env vars only
├── .gitignore                   # Excludes .env, venv, vector stores, nested repos/
├── render.yaml                  # Render Blueprint for Python backend deployment
└── start.sh                     # One-command local runner (API :5000 + UI :8080)
```

## Real Execution Matrix (Honest Status)

| Project | Source Repo | Live Without API Key? | Model(s) in Original Repo | Notes |
| --- | --- | --- | --- | --- |
| **Nexora AI** | [nexora-ai](https://github.com/ishwaryabegumpet-code/nexora-ai) | **Yes** | Extractive word-frequency | Calls original `Backend/app.py:summarize_text()` via `pypdf`. Video summary / Ask Isha links in the repo HTML are placeholders only. |
| **LandSure AI** | [landsure-digitize](https://github.com/ishwaryabegumpet-code/landsure-digitize) | **Yes (Image OCR)** | Tesseract.js (`eng`) | Runs exact regex extraction & SHA-256 hashing client-side. PDF OCR, handwriting/regional scripts, GIS checks, and Supabase multi-user Auth/Storage/Audit Trail are **deployment pending**. |
| **Multi-Tool AI Agent** | [Multi_Tool_AI_Agent](https://github.com/ishwaryabegumpet-code/Multi_Tool_AI_Agent) | **Partial (3 tools live)** | `gemini-3.5-flash-lite` | Calculator, DDGS Web Search, and sandboxed File Reader execute live from `tools.py`. Full autonomous tool-calling agent requires `GEMINI_API_KEY`. |
| **RAG Document Assistant** | [RAG_Document_Assistant](https://github.com/ishwaryabegumpet-code/RAG_Document_Assistant) | **Partial (Chunking live)** | `gemini-embedding-001`, `gemini-3.5-flash-lite` | `pypdf` + `RecursiveCharacterTextSplitter(500, 50)` runs live. Embedding & Q&A require `GEMINI_API_KEY`. (Note: original repo's `requirements.txt` was empty.) |
| **LLM JSON Extractor** | [LLM_JSON_Extractor](https://github.com/ishwaryabegumpet-code/LLM_JSON_Extractor) | No (`GEMINI_API_KEY`) | `gemini-3.8-flash` | Preserves original Pydantic schemas (`InvoiceData` / `ResumeData`) & exact model name. Fixed repo typo `python-dotenvs` in `backend/requirements.txt`. |
| **Streamlit AI Chatbot** | [Streamlit_AI_Chatbot](https://github.com/ishwaryabegumpet-code/Streamlit_AI_Chatbot) | No (`GEMINI_API_KEY`) | `gemini-3.5-flash-lite`, `gemini-embedding-001` | Normal chat + PDF RAG adapted to Flask API. Can also run standalone via `streamlit run app.py`. |
| **BriefReady** | [BriefReady](https://github.com/ishwaryabegumpet-code/BriefReady) | No (`GEMINI_API_KEY`) | `gemini-2.5-flash` (env override) | Original repo has a deterministic `demo_analysis` fallback; **intentionally disabled** in this portfolio so only real Gemini briefs are shown. |

## Security Notes

- `GEMINI_API_KEY` is read **exclusively on the server** from environment variables—never sent to the browser or committed to Git.
- A `.env` file existed inside the upstream `landsure-digitize` repo containing public Supabase config keys; it was **not** copied into `backend/original_sources/` and `repos/` is gitignored.
- `Multi_Tool_AI_Agent`'s `read_file` tool is sandboxed to `sample.txt` and user-uploaded files inside `backend/data/agent_uploads/` to prevent server path traversal.

## Adding Your Resume

Place your existing PDF at:

```text
frontend/public/FINAL RESUME.pdf
```

The **View Resume** and **Download PDF** buttons detect it automatically with no code changes.

## Local Development

```bash
cp .env.example .env
# Optional: add your GEMINI_API_KEY inside .env to enable Gemini-powered projects

chmod +x start.sh
./start.sh
```

- Portfolio frontend: `http://127.0.0.1:8080`
- Python API backend: `http://127.0.0.1:5000/api/health`

## Deployment (Render + GitHub Pages)

Static hosting (GitHub Pages) **cannot** run Python. Deploy the two halves separately:

### 1. Deploy Python Backend on Render

1. Push this `portfolio/` folder to a GitHub repository.
2. In Render, choose **New → Blueprint** (or **New → Web Service** using `rootDir: backend`).
3. Render reads `render.yaml`, installs `backend/requirements.txt`, and runs:
   ```text
   gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --timeout 120
   ```
4. Add environment variables in Render Dashboard:
   - `GEMINI_API_KEY` = your real Gemini API key (never commit it)
   - `ALLOWED_ORIGINS` = `https://ishwaryabegumpet-code.github.io` (or your deployed frontend origin)
5. Copy the live Render URL (e.g. `https://ishwarya-portfolio-api.onrender.com`).

> **Note:** To use persistent ChromaDB vector storage in production for `RAG_Document_Assistant` and `Streamlit_AI_Chatbot`, uncomment `chromadb>=0.6.0` in `backend/requirements.txt` (requires >512 MB RAM on Render). When omitted, the adapter transparently uses exact in-memory cosine similarity over real `gemini-embedding-001` vectors.

### 2. Deploy Static Frontend on GitHub Pages

1. Set `DEPLOYED_BACKEND_URL` in `frontend/js/config.js` to your Render backend URL.
2. Publish the contents of `frontend/` via GitHub Pages (e.g. GitHub Actions workflow or `gh-pages` branch).
3. Visitors can also override the API URL directly in the UI via the **API URL** button in the Projects header.
