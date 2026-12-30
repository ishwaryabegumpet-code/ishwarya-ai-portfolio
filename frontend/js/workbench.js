/**
 * Real interactive workbench runners for all 7 repositories.
 * Every button calls the real Python backend adapter OR real client-side
 * Tesseract.js OCR (LandSure AI). Zero mocked outputs or hardcoded responses.
 */
window.ProjectWorkbench = {
  getApiBase() {
    return window.PORTFOLIO_CONFIG.getApiBaseUrl();
  },

  escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));
  },

  async apiFetch(path, options = {}) {
    const base = this.getApiBase();
    if (!base) {
      throw new Error(
        "No Python backend URL is configured for this static origin. Click 'API URL' in the Projects header to connect your deployed Render backend."
      );
    }
    const res = await fetch(`${base}${path}`, options);
    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      data = null;
    }
    if (!res.ok) {
      const msg = (data && data.error) || `Backend returned HTTP ${res.status}.`;
      const err = new Error(msg);
      err.status = res.status;
      err.code = data && data.code;
      throw err;
    }
    return data;
  },

  showError(el, err) {
    el.hidden = false;
    el.className = "wb-output error";
    const prefix = err.code === "API_KEY_MISSING" ? "API Key Required · " : "Error · ";
    el.textContent = `${prefix}${err.message || err}`;
  },

  render(project, bodyEl, backendStatus) {
    const hasGemini = Boolean(backendStatus && backendStatus.gemini_configured);
    const backendOnline = Boolean(backendStatus && backendStatus.status === "ok");

    switch (project.id) {
      case "nexora-ai":
        return this.mountNexora(bodyEl, backendOnline);
      case "landsure-digitize":
        return this.mountLandSure(bodyEl);
      case "Multi_Tool_AI_Agent":
        return this.mountMultiToolAgent(bodyEl, backendOnline, hasGemini);
      case "RAG_Document_Assistant":
        return this.mountRagAssistant(bodyEl, backendOnline, hasGemini);
      case "LLM_JSON_Extractor":
        return this.mountJsonExtractor(bodyEl, backendOnline, hasGemini, project);
      case "Streamlit_AI_Chatbot":
        return this.mountChatbot(bodyEl, backendOnline, hasGemini, project);
      case "BriefReady":
        return this.mountBriefReady(bodyEl, backendOnline, hasGemini, project);
      default:
        bodyEl.innerHTML = `<div class="wb-note warn">Deployment pending for this project.</div>`;
    }
  },

  // 1. Nexora AI — Real PDF extractive summarizer (NO API key needed)
  mountNexora(el, backendOnline) {
    el.innerHTML = `
      <div class="wb-note ${backendOnline ? "" : "warn"}">
        <strong>Real Backend Execution:</strong> Calls the original <code>summarize_text()</code> function from <code>nexora-ai/Backend/app.py</code> using <code>pypdf</code>. No LLM or API key required. Video summarization and 'Ask Isha' are not implemented in the repo.
      </div>
      <div class="file-drop">
        <input type="file" id="nxFile" accept=".pdf,application/pdf" />
        <label style="font-size:0.85rem;color:var(--text-secondary);">
          Max sentences:
          <input type="number" id="nxSentences" value="5" min="1" max="15" class="text-input" style="width:76px;display:inline-block;padding:0.35rem 0.5rem;margin-left:0.35rem;" />
        </label>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-primary btn-sm" id="nxRunBtn">Summarize PDF</button>
      </div>
      <div class="wb-output" id="nxOutput" hidden></div>
    `;

    el.querySelector("#nxRunBtn").addEventListener("click", async () => {
      const file = el.querySelector("#nxFile").files[0];
      const out = el.querySelector("#nxOutput");
      const maxSentences = el.querySelector("#nxSentences").value || "5";
      if (!file) {
        this.showError(out, new Error("Please select a .pdf file with selectable text first."));
        return;
      }
      const btn = el.querySelector("#nxRunBtn");
      btn.disabled = true;
      btn.textContent = "Summarizing…";
      out.hidden = false;
      out.className = "wb-output";
      out.textContent = "Extracting PDF text and scoring sentences on the Python backend…";
      try {
        const fd = new FormData();
        fd.append("pdf", file);
        fd.append("max_sentences", maxSentences);
        const res = await this.apiFetch("/api/nexora/summarize", { method: "POST", body: fd });
        out.className = "wb-output success";
        out.innerHTML = `
          <div class="wb-meta-line">${this.escapeHtml(res.filename)} · ${res.pages} page(s) · ${res.characters_extracted} chars extracted</div>
          <div style="white-space:pre-wrap;">${this.escapeHtml(res.summary)}</div>
        `;
      } catch (err) {
        this.showError(out, err);
      } finally {
        btn.disabled = false;
        btn.textContent = "Summarize PDF";
      }
    });
  },

  // 2. LandSure AI — Real browser-side Tesseract.js OCR + regex extraction
  mountLandSure(el) {
    const fields = window.LandSureOCR.FIELDS;
    el.innerHTML = `
      <div class="wb-note">
        <strong>Real Browser OCR (Live):</strong> Uses <code>tesseract.js</code> (English) + the exact SHA-256 hashing and regex field extraction patterns from <code>landsure-digitize/src/components/landsure-app.tsx</code>. Processing happens locally in your browser—no image is uploaded to a third-party server.<br/>
        <strong>Scope note:</strong> PDF OCR, multilingual/handwriting OCR, GIS reference verification, and Supabase Auth/Storage/Audit Trail persistence are <em>deployment pending</em>.
      </div>
      <div class="file-drop">
        <input type="file" id="lsFile" accept=".jpg,.jpeg,.png,image/jpeg,image/png" />
        <span class="muted-text" style="margin:0;font-size:0.8rem;">JPG, JPEG, PNG &middot; Max 10 MB</span>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-primary btn-sm" id="lsRunBtn">Run Image OCR</button>
      </div>
      <div class="wb-output" id="lsOutput" hidden></div>
    `;

    el.querySelector("#lsRunBtn").addEventListener("click", async () => {
      const file = el.querySelector("#lsFile").files[0];
      const out = el.querySelector("#lsOutput");
      if (!file) {
        this.showError(out, new Error("Please select a JPG, JPEG, or PNG land record image."));
        return;
      }
      const btn = el.querySelector("#lsRunBtn");
      btn.disabled = true;
      btn.textContent = "Running OCR…";
      out.hidden = false;
      out.className = "wb-output";
      try {
        const res = await window.LandSureOCR.runImageOcr(file, (status) => {
          out.textContent = status;
        });
        out.className = "wb-output success";
        const cards = fields
          .map(([key, label]) => {
            const val = res.fields[key] || "— not detected —";
            return `<div class="kv-card"><span>${this.escapeHtml(label)}</span><strong>${this.escapeHtml(val)}</strong></div>`;
          })
          .join("");
        out.innerHTML = `
          <div class="wb-meta-line">${this.escapeHtml(res.filename)} · SHA-256: ${res.sha256.slice(0, 24)}…</div>
          <div class="kv-grid">${cards}</div>
          <div style="margin-top:1rem;">
            <strong style="font-size:0.8rem;color:var(--text-secondary);">RAW OCR TEXT</strong>
            <pre style="margin:0.4rem 0 0;padding:0.75rem;background:rgba(255,255,255,0.03);border:1px solid var(--border-subtle);border-radius:6px;white-space:pre-wrap;font-family:var(--font-mono);font-size:0.78rem;">${this.escapeHtml(res.raw_text || "(No readable text detected in this image.)")}</pre>
          </div>
        `;
      } catch (err) {
        this.showError(out, err);
      } finally {
        btn.disabled = false;
        btn.textContent = "Run Image OCR";
      }
    });
  },

  // 3. Multi-Tool AI Agent — Real direct tools (no key) + full Gemini agent (key required)
  mountMultiToolAgent(el, backendOnline, hasGemini) {
    el.innerHTML = `
      <div class="wb-note ${hasGemini ? "" : "warn"}">
        <strong>Hybrid Execution:</strong> The 3 Python tools from <code>Multi_Tool_AI_Agent/tools.py</code> (Calculator, Web Search via DDGS, sandboxed File Reader) run <strong>live without any API key</strong>.
        ${hasGemini ? "Full Gemini autonomous agent mode is online." : "Full autonomous agent mode (<code>gemini-3.5-flash-lite</code>) requires <code>GEMINI_API_KEY</code> on the backend."}
      </div>

      <div class="wb-tabs" role="tablist">
        <button type="button" class="filter-tab active" data-tab="tools">Direct Tools (No Key)</button>
        <button type="button" class="filter-tab" data-tab="agent">Full AI Agent ${hasGemini ? "(Live)" : "(Key Required)"}</button>
      </div>

      <div id="agentTabTools">
        <div class="wb-section">
          <h3>1. Calculator Tool (AST Safe Evaluator)</h3>
          <div style="display:flex;gap:0.6rem;flex-wrap:wrap;">
            <input type="text" id="agCalcInput" class="text-input" placeholder="e.g. (145 * 18) + 2**5" style="flex:1;min-width:200px;" />
            <button type="button" class="btn btn-primary btn-sm" id="agCalcBtn">Calculate</button>
          </div>
          <div class="wb-output mono" id="agCalcOut" hidden></div>
        </div>

        <div class="wb-section">
          <h3>2. Web Search Tool (DuckDuckGo / DDGS)</h3>
          <div style="display:flex;gap:0.6rem;flex-wrap:wrap;">
            <input type="text" id="agSearchInput" class="text-input" placeholder="e.g. Retrieval Augmented Generation paper" style="flex:1;min-width:200px;" />
            <button type="button" class="btn btn-primary btn-sm" id="agSearchBtn">Search</button>
          </div>
          <div class="wb-output" id="agSearchOut" hidden></div>
        </div>

        <div class="wb-section">
          <h3>3. Sandboxed File Reader (TXT / MD / CSV)</h3>
          <div style="display:flex;gap:0.6rem;flex-wrap:wrap;align-items:center;">
            <select id="agFileSelect" class="select-input" style="flex:1;min-width:180px;"><option value="sample.txt">sample.txt</option></select>
            <button type="button" class="btn btn-primary btn-sm" id="agReadBtn">Read File</button>
          </div>
          <div style="margin-top:0.65rem;display:flex;gap:0.6rem;align-items:center;flex-wrap:wrap;">
            <input type="file" id="agUploadFile" accept=".txt,.md,.csv" />
            <button type="button" class="btn btn-secondary btn-sm" id="agUploadBtn">Upload to Sandbox</button>
          </div>
          <div class="wb-output mono" id="agFileOut" hidden></div>
        </div>
      </div>

      <div id="agentTabFull" hidden>
        <label class="field-label" for="agPrompt">Ask the autonomous agent (calls Web Search, Calculator, or File Reader automatically)</label>
        <textarea id="agPrompt" class="text-area" placeholder="Example: Read sample.txt and summarize it, or calculate (1234 * 56) / 7."></textarea>
        <div class="btn-row">
          <button type="button" class="btn btn-primary btn-sm" id="agRunBtn">Run AI Agent</button>
        </div>
        <div class="wb-output" id="agRunOut" hidden></div>
      </div>
    `;

    // Tabs
    const tabBtns = el.querySelectorAll("[data-tab]");
    tabBtns.forEach((b) =>
      b.addEventListener("click", () => {
        tabBtns.forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        const isTools = b.dataset.tab === "tools";
        el.querySelector("#agentTabTools").hidden = !isTools;
        el.querySelector("#agentTabFull").hidden = isTools;
      })
    );

    const refreshFiles = async () => {
      if (!backendOnline) return;
      try {
        const res = await this.apiFetch("/api/agent/files");
        const sel = el.querySelector("#agFileSelect");
        sel.innerHTML = (res.files || ["sample.txt"])
          .map((f) => `<option value="${this.escapeHtml(f)}">${this.escapeHtml(f)}</option>`)
          .join("");
      } catch (_) {}
    };
    refreshFiles();

    // Calculator
    el.querySelector("#agCalcBtn").addEventListener("click", async () => {
      const out = el.querySelector("#agCalcOut");
      const expr = el.querySelector("#agCalcInput").value.trim();
      try {
        const res = await this.apiFetch("/api/agent/tool/calculator", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ expression: expr })
        });
        out.hidden = false;
        out.className = "wb-output mono success";
        out.textContent = `${res.expression} = ${res.result}`;
      } catch (err) {
        this.showError(out, err);
      }
    });

    // Search
    el.querySelector("#agSearchBtn").addEventListener("click", async () => {
      const out = el.querySelector("#agSearchOut");
      const query = el.querySelector("#agSearchInput").value.trim();
      const btn = el.querySelector("#agSearchBtn");
      btn.disabled = true;
      btn.textContent = "Searching…";
      try {
        const res = await this.apiFetch("/api/agent/tool/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query })
        });
        out.hidden = false;
        out.className = "wb-output success";
        out.textContent = res.result;
      } catch (err) {
        this.showError(out, err);
      } finally {
        btn.disabled = false;
        btn.textContent = "Search";
      }
    });

    // Read file
    el.querySelector("#agReadBtn").addEventListener("click", async () => {
      const out = el.querySelector("#agFileOut");
      const file_path = el.querySelector("#agFileSelect").value;
      try {
        const res = await this.apiFetch("/api/agent/tool/read_file", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ file_path })
        });
        out.hidden = false;
        out.className = "wb-output mono success";
        out.textContent = res.result;
      } catch (err) {
        this.showError(out, err);
      }
    });

    // Upload file
    el.querySelector("#agUploadBtn").addEventListener("click", async () => {
      const file = el.querySelector("#agUploadFile").files[0];
      const out = el.querySelector("#agFileOut");
      if (!file) {
        this.showError(out, new Error("Choose a .txt, .md, or .csv file to upload."));
        return;
      }
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await this.apiFetch("/api/agent/upload", { method: "POST", body: fd });
        await refreshFiles();
        el.querySelector("#agFileSelect").value = res.filename;
        out.hidden = false;
        out.className = "wb-output mono success";
        out.textContent = `Uploaded '${res.filename}' to the authorized sandbox. Click 'Read File' to inspect it.`;
      } catch (err) {
        this.showError(out, err);
      }
    });

    // Full Gemini Agent
    el.querySelector("#agRunBtn").addEventListener("click", async () => {
      const out = el.querySelector("#agRunOut");
      const question = el.querySelector("#agPrompt").value.trim();
      const btn = el.querySelector("#agRunBtn");
      btn.disabled = true;
      btn.textContent = "Running Agent…";
      try {
        const res = await this.apiFetch("/api/agent/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question })
        });
        out.hidden = false;
        out.className = "wb-output success";
        const calls = (res.tools_called || [])
          .map((c) => `• ${c.tool}(${JSON.stringify(c.input)})`)
          .join("\n");
        out.innerHTML = `
          <div class="wb-meta-line">Model: ${this.escapeHtml(res.model)} · Tools invoked: ${(res.tools_called || []).length}</div>
          <div style="white-space:pre-wrap;">${this.escapeHtml(res.answer)}</div>
          ${calls ? `<pre style="margin-top:0.85rem;font-family:var(--font-mono);font-size:0.76rem;color:var(--text-secondary);white-space:pre-wrap;">${this.escapeHtml(calls)}</pre>` : ""}
        `;
      } catch (err) {
        this.showError(out, err);
      } finally {
        btn.disabled = false;
        btn.textContent = "Run AI Agent";
      }
    });
  },

  // 4. RAG Document Assistant
  mountRagAssistant(el, _backendOnline, hasGemini) {
    let activeDocId = null;
    el.innerHTML = `
      <div class="wb-note ${hasGemini ? "" : "warn"}">
        <strong>Pipeline:</strong> <code>pypdf</code> + <code>RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=50)</code> + <code>gemini-embedding-001</code> + <code>gemini-3.5-flash-lite</code>.
        Text extraction &amp; chunking work <strong>live without an API key</strong>. ${hasGemini ? "Embedding & Q&A are live." : "Embedding & Q&A require <code>GEMINI_API_KEY</code> on the backend."}
      </div>
      <div class="file-drop">
        <input type="file" id="ragFile" accept=".pdf,.txt,application/pdf,text/plain" />
        <button type="button" class="btn btn-secondary btn-sm" id="ragPreviewBtn">Preview Real Chunks (No Key)</button>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-primary btn-sm" id="ragIndexBtn">Embed &amp; Index Document</button>
        <button type="button" class="btn btn-secondary btn-sm" id="ragSampleBtn">Load Repo sample.txt Chunks</button>
      </div>
      <div class="wb-output" id="ragIndexOut" hidden></div>

      <div class="wb-section">
        <h3>Ask a Question About the Indexed Document</h3>
        <input type="text" id="ragQuestion" class="text-input" placeholder="e.g. What is Machine Learning according to this document?" />
        <div class="btn-row">
          <button type="button" class="btn btn-primary btn-sm" id="ragAskBtn">Ask RAG Pipeline</button>
        </div>
        <div class="wb-output" id="ragAskOut" hidden></div>
      </div>
    `;

    el.querySelector("#ragPreviewBtn").addEventListener("click", async () => {
      const file = el.querySelector("#ragFile").files[0];
      const out = el.querySelector("#ragIndexOut");
      if (!file) {
        this.showError(out, new Error("Choose a .pdf or .txt file first, or click 'Load Repo sample.txt Chunks'."));
        return;
      }
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await this.apiFetch("/api/rag/preview", { method: "POST", body: fd });
        this.renderChunks(out, res);
      } catch (err) {
        this.showError(out, err);
      }
    });

    el.querySelector("#ragSampleBtn").addEventListener("click", async () => {
      const out = el.querySelector("#ragIndexOut");
      try {
        const sample = await this.apiFetch("/api/rag/sample");
        const res = await this.apiFetch("/api/rag/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: sample.content, filename: sample.filename })
        });
        this.renderChunks(out, res);
      } catch (err) {
        this.showError(out, err);
      }
    });

    el.querySelector("#ragIndexBtn").addEventListener("click", async () => {
      const file = el.querySelector("#ragFile").files[0];
      const out = el.querySelector("#ragIndexOut");
      if (!file) {
        this.showError(out, new Error("Upload a PDF or TXT file before indexing."));
        return;
      }
      const btn = el.querySelector("#ragIndexBtn");
      btn.disabled = true;
      btn.textContent = "Indexing…";
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await this.apiFetch("/api/rag/index", { method: "POST", body: fd });
        activeDocId = res.doc_id;
        out.hidden = false;
        out.className = "wb-output success";
        out.innerHTML = `<div class="wb-meta-line">Indexed '${this.escapeHtml(res.filename)}' · ${res.chunks} chunks · ${this.escapeHtml(res.vector_backend)}</div>Ready for questions (doc_id: <code>${this.escapeHtml(res.doc_id)}</code>).`;
      } catch (err) {
        this.showError(out, err);
      } finally {
        btn.disabled = false;
        btn.textContent = "Embed & Index Document";
      }
    });

    el.querySelector("#ragAskBtn").addEventListener("click", async () => {
      const out = el.querySelector("#ragAskOut");
      const question = el.querySelector("#ragQuestion").value.trim();
      try {
        const res = await this.apiFetch("/api/rag/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ doc_id: activeDocId, question })
        });
        out.hidden = false;
        out.className = "wb-output success";
        const chunksHtml = (res.chunks_retrieved || [])
          .map((c, i) => `<div class="chunk-item"><strong>Passage ${i + 1}:</strong> ${this.escapeHtml(c)}</div>`)
          .join("");
        out.innerHTML = `
          <div class="wb-meta-line">Model: ${this.escapeHtml(res.model)} · Vector DB: ${this.escapeHtml(res.vector_backend)}</div>
          <div style="white-space:pre-wrap;">${this.escapeHtml(res.answer)}</div>
          <div class="chunk-list">${chunksHtml}</div>
        `;
      } catch (err) {
        this.showError(out, err);
      }
    });
  },

  renderChunks(out, res) {
    out.hidden = false;
    out.className = "wb-output success";
    const items = (res.chunks || [])
      .map((c, i) => `<div class="chunk-item"><strong>Chunk ${i + 1}:</strong> ${this.escapeHtml(c)}</div>`)
      .join("");
    out.innerHTML = `
      <div class="wb-meta-line">${this.escapeHtml(res.filename)} · ${res.characters} chars · ${res.total_chunks} chunk(s) (size=${res.chunk_size}, overlap=${res.chunk_overlap})</div>
      <p style="font-size:0.82rem;color:var(--text-secondary);margin:0;">${this.escapeHtml(res.note)}</p>
      <div class="chunk-list">${items}</div>
    `;
  },

  // 5. LLM JSON Extractor
  mountJsonExtractor(el, _backendOnline, hasGemini, project) {
    el.innerHTML = `
      <div class="wb-note ${hasGemini ? "" : "warn"}">
        <strong>Original Pipeline:</strong> Uses Pydantic schemas (<code>InvoiceData</code> / <code>ResumeData</code>) and <code>prompt.py</code> with model <code>${this.escapeHtml(project.modelLabel)}</code>.
        ${hasGemini ? "Gemini API is configured on the backend." : "<strong>API key required:</strong> Set <code>GEMINI_API_KEY</code> on the backend server to execute real extraction."}
      </div>
      <label class="field-label" for="extType">Document Type</label>
      <select id="extType" class="select-input">
        <option value="invoice">invoice (invoice_number, customer_name, amount, date)</option>
        <option value="resume">resume (name, email, phone, skills, education, experience)</option>
      </select>
      <label class="field-label" for="extText">Paste raw document text</label>
      <textarea id="extText" class="text-area" placeholder="Paste an invoice or resume text here…"></textarea>
      <div class="btn-row">
        <button type="button" class="btn btn-primary btn-sm" id="extRunBtn">Extract Structured JSON</button>
      </div>
      <div class="wb-output mono" id="extOut" hidden></div>
    `;

    el.querySelector("#extRunBtn").addEventListener("click", async () => {
      const out = el.querySelector("#extOut");
      const btn = el.querySelector("#extRunBtn");
      btn.disabled = true;
      btn.textContent = "Extracting…";
      try {
        const res = await this.apiFetch("/api/extractor/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            document_type: el.querySelector("#extType").value,
            document_text: el.querySelector("#extText").value
          })
        });
        out.hidden = false;
        out.className = "wb-output mono success";
        out.textContent = JSON.stringify(res.data, null, 2);
      } catch (err) {
        this.showError(out, err);
      } finally {
        btn.disabled = false;
        btn.textContent = "Extract Structured JSON";
      }
    });
  },

  // 6. Streamlit AI Chatbot
  mountChatbot(el, _backendOnline, hasGemini, project) {
    let activePdfId = null;
    let activePdfName = null;
    el.innerHTML = `
      <div class="wb-note ${hasGemini ? "" : "warn"}">
        <strong>Original Pipeline:</strong> Dual-mode chat + PDF RAG from <code>Streamlit_AI_Chatbot/app.py</code> (models: <code>${this.escapeHtml(project.modelLabel)}</code>).
        ${hasGemini ? "Gemini API is configured on the backend." : "<strong>API key required:</strong> Set <code>GEMINI_API_KEY</code> on the backend server for real responses."}
      </div>
      <div class="file-drop" style="margin-bottom:1rem;">
        <input type="file" id="cbFile" accept=".pdf,application/pdf" />
        <button type="button" class="btn btn-secondary btn-sm" id="cbUploadBtn">Attach PDF for RAG Mode</button>
      </div>
      <div id="cbStatus" class="muted-text" style="font-size:0.82rem;margin-bottom:0.85rem;">Mode: General Gemini chat</div>
      <div class="chat-log" id="cbLog"></div>
      <div style="display:flex;gap:0.6rem;flex-wrap:wrap;">
        <input type="text" id="cbInput" class="text-input" placeholder="Ask a question…" style="flex:1;min-width:220px;" />
        <button type="button" class="btn btn-primary btn-sm" id="cbSendBtn">Send</button>
      </div>
      <div class="wb-output" id="cbErr" hidden></div>
    `;

    const log = el.querySelector("#cbLog");
    const errBox = el.querySelector("#cbErr");
    const status = el.querySelector("#cbStatus");

    el.querySelector("#cbUploadBtn").addEventListener("click", async () => {
      const file = el.querySelector("#cbFile").files[0];
      errBox.hidden = true;
      if (!file) {
        this.showError(errBox, new Error("Select a PDF file first."));
        return;
      }
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await this.apiFetch("/api/chatbot/upload", { method: "POST", body: fd });
        activePdfId = res.document_id;
        activePdfName = res.document_name;
        status.textContent = `Mode: PDF RAG (${activePdfName}, ${res.total_chunks} chunks indexed)`;
      } catch (err) {
        this.showError(errBox, err);
      }
    });

    const send = async () => {
      const input = el.querySelector("#cbInput");
      const q = input.value.trim();
      errBox.hidden = true;
      if (!q) return;
      const btn = el.querySelector("#cbSendBtn");
      btn.disabled = true;
      try {
        const res = await this.apiFetch("/api/chatbot/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: q, document_id: activePdfId })
        });
        input.value = "";
        const u = document.createElement("div");
        u.className = "chat-bubble user";
        u.textContent = q;
        const a = document.createElement("div");
        a.className = "chat-bubble assistant";
        a.textContent = res.answer;
        log.append(u, a);
        log.scrollTop = log.scrollHeight;
      } catch (err) {
        this.showError(errBox, err);
      } finally {
        btn.disabled = false;
      }
    };

    el.querySelector("#cbSendBtn").addEventListener("click", send);
    el.querySelector("#cbInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") send();
    });
  },

  // 7. BriefReady
  mountBriefReady(el, _backendOnline, hasGemini, project) {
    el.innerHTML = `
      <div class="wb-note ${hasGemini ? "" : "warn"}">
        <strong>Original Pipeline:</strong> Uses <code>SYSTEM_INSTRUCTIONS</code> from <code>BriefReady/app.py</code> (model: <code>${this.escapeHtml(project.modelLabel)}</code>).
        ${hasGemini ? "Gemini API is online." : "<strong>API key required:</strong> The original repo contains a non-AI demo fallback, which is intentionally disabled here so only real Gemini output is shown."}
      </div>
      <label class="field-label" for="brInput">Paste a vague project request (20–12,000 characters)</label>
      <textarea id="brInput" class="text-area" placeholder="Example: We need a modern, simple website for our small bakery where customers can view our menu and message us quickly before the festival season."></textarea>
      <div class="btn-row">
        <button type="button" class="btn btn-primary btn-sm" id="brRunBtn">Generate Project Brief</button>
      </div>
      <div class="wb-output" id="brOut" hidden></div>
    `;

    el.querySelector("#brRunBtn").addEventListener("click", async () => {
      const out = el.querySelector("#brOut");
      const btn = el.querySelector("#brRunBtn");
      btn.disabled = true;
      btn.textContent = "Generating…";
      try {
        const res = await this.apiFetch("/api/briefready/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ request: el.querySelector("#brInput").value })
        });
        const r = res.result || {};
        out.hidden = false;
        out.className = "wb-output success";
        const renderList = (title, items, fmt) => {
          if (!items || !items.length) return "";
          return `<div style="margin-top:0.9rem;"><strong style="font-size:0.8rem;color:var(--accent);">${this.escapeHtml(title)}</strong><ul style="margin:0.35rem 0 0;padding-left:1.2rem;">${items.map((x) => `<li>${fmt(x)}</li>`).join("")}</ul></div>`;
        };
        out.innerHTML = `
          <div class="wb-meta-line">Mode: ${this.escapeHtml(res.mode)} · Model: ${this.escapeHtml(res.model)}</div>
          <h3 style="margin:0.25rem 0;font-family:var(--font-display);">${this.escapeHtml(r.project_title || "Project Brief")}</h3>
          <p style="margin:0.35rem 0 0;color:var(--text-secondary);">${this.escapeHtml(r.summary || "")}</p>
          ${renderList("CONFIRMED REQUIREMENTS", r.confirmed_requirements, (x) => `${this.escapeHtml(x.item)} ${x.evidence ? `<em>(“${this.escapeHtml(x.evidence)}”)</em>` : ""}`)}
          ${renderList("UNCLEAR WORDING", r.unclear_wording, (x) => `<strong>${this.escapeHtml(x.wording)}:</strong> ${this.escapeHtml(x.why_unclear)}`)}
          ${renderList("MISSING DECISIONS", r.missing_decisions, (x) => `<strong>${this.escapeHtml(x.decision)}:</strong> ${this.escapeHtml(x.why_needed)}`)}
          ${renderList("DELIVERABLES", r.deliverables, (x) => `${this.escapeHtml(x.item)} <span style="color:var(--text-muted);">(${this.escapeHtml(x.basis || "")})</span>`)}
          ${renderList("CLIENT QUESTIONS", r.client_questions, (x) => `<code>${this.escapeHtml(x.priority || "Review")}</code> ${this.escapeHtml(x.question)}`)}
        `;
      } catch (err) {
        this.showError(out, err);
      } finally {
        btn.disabled = false;
        btn.textContent = "Generate Project Brief";
      }
    });
  }
};
