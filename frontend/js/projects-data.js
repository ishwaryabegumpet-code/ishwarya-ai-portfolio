/**
 * Factual metadata for all 7 exact GitHub repositories owned by Ishwarya Begumpet.
 * Every description, dependency, model name, input, and output below was verified
 * directly by inspecting the cloned repository source code.
 */
window.PORTFOLIO_PROJECTS = [
  {
    id: "nexora-ai",
    name: "Nexora AI",
    subtitle: "Extractive PDF Summarizer",
    repoUrl: "https://github.com/ishwaryabegumpet-code/nexora-ai",
    category: "NLP & Documents",
    tech: ["Python", "Flask", "Flask-CORS", "pypdf", "HTML/CSS/JS"],
    shortDescription:
      "Extracts text from uploaded PDF documents and generates a concise summary using word-frequency sentence scoring and stop-word filtering—no external LLM API required.",
    inputSpec: "Uploaded PDF file (.pdf) containing selectable text.",
    outputSpec: "JSON containing filename and top-ranked sentences (default 5) in original document order.",
    apiKeyRequired: false,
    executionMode: "backend_live",
    honestyNote:
      "Only PDF summarization is implemented in the repository's Backend/app.py. Video intelligence and 'Ask Isha' UI links in the repo's HTML are placeholders and are intentionally not simulated here.",
    hasRunner: true,
    runnerLabel: "Run Project",
    statusKey: "nexora-ai",
    modelLabel: "Algorithmic (no LLM)",
    featured: true,
    keywords: "nexora pdf summarizer flask pypdf nlp extractive summary"
  },
  {
    id: "landsure-digitize",
    name: "LandSure AI",
    subtitle: "Land Record OCR & Field Extraction",
    repoUrl: "https://github.com/ishwaryabegumpet-code/landsure-digitize",
    category: "Computer Vision & OCR",
    tech: ["React 19", "TypeScript", "Vite", "TanStack Start", "Tesseract.js", "Supabase", "Tailwind CSS"],
    shortDescription:
      "Land-record digitization and validation platform with browser-side English image OCR, SHA-256 document integrity hashing, and regex extraction for owner, survey, khata, area, and location fields.",
    inputSpec: "JPG, JPEG, or PNG image of a land record document (max 10 MB).",
    outputSpec: "Raw Tesseract OCR text, SHA-256 file hash, and parsed fields (owner, survey/khasra no., khata no., area, village, tehsil, district, classification).",
    apiKeyRequired: false,
    executionMode: "client_ocr",
    honestyNote:
      "The image OCR, regex field parser, and SHA-256 hash run live in your browser using the exact logic from src/components/landsure-app.tsx. PDF OCR, handwriting/regional scripts, GIS verification, and Supabase multi-user Auth/Storage/Audit Trail are deployment pending.",
    hasRunner: true,
    runnerLabel: "Run Image OCR",
    statusKey: "landsure-digitize",
    modelLabel: "Tesseract.js (eng)",
    featured: true,
    keywords: "landsure land record ocr tesseract digitize sih26018 supabase react typescript"
  },
  {
    id: "Multi_Tool_AI_Agent",
    name: "Multi-Tool AI Agent",
    subtitle: "Function-Calling Agent & Tools",
    repoUrl: "https://github.com/ishwaryabegumpet-code/Multi_Tool_AI_Agent",
    category: "AI Agents",
    tech: ["Python", "google-genai", "DDGS", "AST Evaluator", "python-dotenv"],
    shortDescription:
      "Gemini-powered agent with automatic function calling (max 5 remote calls) equipped with three Python tools: DuckDuckGo web search, a safe AST math calculator, and an authorized TXT/MD/CSV file reader.",
    inputSpec: "Natural-language query for the full agent, or direct inputs for Calculator, Web Search, and sandboxed File Reader.",
    outputSpec: "Agent answer with tool-call trace (when GEMINI_API_KEY is configured), or real tool outputs directly from tools.py.",
    apiKeyRequired: true,
    partialLive: true,
    executionMode: "hybrid",
    honestyNote:
      "Calculator, Web Search (DDGS), and sandboxed File Reader execute live from the original tools.py without any API key. The autonomous Gemini agent loop requires GEMINI_API_KEY on the backend.",
    hasRunner: true,
    runnerLabel: "Run Project",
    statusKey: "Multi_Tool_AI_Agent",
    modelLabel: "gemini-3.5-flash-lite",
    featured: true,
    keywords: "agent tools calculator web search ddgs file reader gemini function calling"
  },
  {
    id: "RAG_Document_Assistant",
    name: "RAG Document Assistant",
    subtitle: "Retrieval-Augmented Q&A Pipeline",
    repoUrl: "https://github.com/ishwaryabegumpet-code/RAG_Document_Assistant",
    category: "RAG & Retrieval",
    tech: ["Python", "ChromaDB", "google-genai", "pypdf", "langchain-text-splitters"],
    shortDescription:
      "Document question-answering pipeline that parses PDF/TXT files, splits text into 500-char overlapping chunks, embeds them with Gemini, stores vectors, retrieves top-3 passages, and generates grounded answers.",
    inputSpec: "PDF or TXT file plus a natural-language question about its contents.",
    outputSpec: "Real chunking preview (no key needed) or grounded answer alongside the exact retrieved passages (requires GEMINI_API_KEY).",
    apiKeyRequired: true,
    partialLive: true,
    executionMode: "hybrid",
    honestyNote:
      "Note: the original repo's requirements.txt was empty; verified packages are supplied in the portfolio backend. Text extraction and chunking run live without an API key; embedding and Q&A require GEMINI_API_KEY.",
    hasRunner: true,
    runnerLabel: "Run Project",
    statusKey: "RAG_Document_Assistant",
    modelLabel: "gemini-embedding-001 + gemini-3.5-flash-lite",
    featured: true,
    keywords: "rag retrieval chromadb embeddings pdf txt qa question answering langchain"
  },
  {
    id: "LLM_JSON_Extractor",
    name: "LLM JSON Extractor",
    subtitle: "Schema-Validated Structured Output",
    repoUrl: "https://github.com/ishwaryabegumpet-code/LLM_JSON_Extractor",
    category: "LLM Pipelines",
    tech: ["Python", "google-genai", "Pydantic", "python-dotenv"],
    shortDescription:
      "Structured extraction pipeline that converts raw invoice or resume text into strictly typed JSON validated with Pydantic schemas (InvoiceData / ResumeData) using Gemini's native JSON schema output.",
    inputSpec: "Document type (invoice or resume) and pasted raw document text.",
    outputSpec: "Schema-validated JSON object (null for missing fields, never invented).",
    apiKeyRequired: true,
    executionMode: "api_key_required",
    honestyNote:
      "Preserves exact model name 'gemini-3.8-flash' from extractor.py (and fixes the repo's requirements.txt typo 'python-dotenvs' in the backend manifest). Requires GEMINI_API_KEY for real execution.",
    hasRunner: true,
    runnerLabel: "Open Workbench",
    statusKey: "LLM_JSON_Extractor",
    modelLabel: "gemini-3.8-flash",
    featured: false,
    keywords: "llm json extractor invoice resume pydantic structured output gemini schema"
  },
  {
    id: "Streamlit_AI_Chatbot",
    name: "Streamlit AI Chatbot",
    subtitle: "Chat & PDF RAG Assistant",
    repoUrl: "https://github.com/ishwaryabegumpet-code/Streamlit_AI_Chatbot",
    category: "RAG & Retrieval",
    tech: ["Python", "Streamlit", "google-genai", "ChromaDB", "pypdf", "langchain-text-splitters"],
    shortDescription:
      "Dual-mode conversational assistant (branded internally as Nexora AI Assistant) supporting general Gemini chat as well as PDF upload with SHA-256 deduplication and top-3 context retrieval.",
    inputSpec: "Chat prompt, with an optional PDF file to switch into document-grounded RAG mode.",
    outputSpec: "Assistant response (normal chat or grounded in retrieved PDF chunks).",
    apiKeyRequired: true,
    executionMode: "api_key_required",
    honestyNote:
      "Original app runs via `streamlit run app.py`. Adapted here behind a Flask API while preserving the exact prompt, chunking, and model names ('gemini-3.5-flash-lite', 'gemini-embedding-001'). Requires GEMINI_API_KEY.",
    hasRunner: true,
    runnerLabel: "Open Workbench",
    statusKey: "Streamlit_AI_Chatbot",
    modelLabel: "gemini-3.5-flash-lite + gemini-embedding-001",
    featured: false,
    keywords: "streamlit chatbot pdf rag assistant gemini chromadb conversation"
  },
  {
    id: "BriefReady",
    name: "BriefReady",
    subtitle: "Evidence-Grounded Project Briefs",
    repoUrl: "https://github.com/ishwaryabegumpet-code/BriefReady",
    category: "LLM Pipelines",
    tech: ["Python", "Flask", "Gunicorn", "Requests", "HTML/CSS/JS", "Gemini API"],
    shortDescription:
      "Converts vague client project requests (20–12,000 chars) into structured briefs separating confirmed requirements (with exact quotes), unclear wording, missing decisions, deliverables, and prioritized client questions.",
    inputSpec: "Vague project request text between 20 and 12,000 characters.",
    outputSpec: "Structured JSON project brief with interactive deliverables checklist and copy-to-clipboard export.",
    apiKeyRequired: true,
    executionMode: "api_key_required",
    honestyNote:
      "Original BriefReady/app.py includes a non-AI fallback ('demo_analysis') when GEMINI_API_KEY is missing. To honor real-execution standards, this portfolio workbench disables the fallback and only displays real Gemini output.",
    hasRunner: true,
    runnerLabel: "Open Workbench",
    statusKey: "BriefReady",
    modelLabel: "gemini-2.5-flash",
    featured: true,
    keywords: "briefready clarivo flask project brief requirements client gemini render"
  }
];

window.PORTFOLIO_SKILLS = [
  {
    group: "Languages & Core",
    items: ["Python", "Java", "C", "C++", "SQL", "JavaScript", "TypeScript", "HTML5 & CSS3"]
  },
  {
    group: "AI & LLM Engineering",
    items: [
      "Google Gemini API (google-genai)",
      "LangChain",
      "Prompt Engineering",
      "Structured JSON Outputs",
      "RAG Pipelines",
      "Text Chunking & Embeddings",
      "Function-Calling Agents"
    ]
  },
  {
    group: "Data & Retrieval",
    items: ["ChromaDB", "MySQL", "Pydantic", "pypdf", "langchain-text-splitters", "Tesseract.js (OCR)", "DDGS Search"]
  },
  {
    group: "Web, APIs & Deployment",
    items: ["Flask", "Flask-CORS", "Gunicorn", "Streamlit", "React & Vite", "Git & GitHub", "Render & Cloud Run"]
  },
  {
    group: "Spoken Languages",
    items: ["English", "Telugu", "Hindi"]
  }
];
