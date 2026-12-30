/**
 * Main portfolio interactivity:
 * - Skills & Projects rendering from factual repo data
 * - Instant project search & category filtering
 * - Real Python backend health check (honest online/partial/offline indicator)
 * - Resume PDF availability check
 * - Mobile nav toggle, smooth scroll reveal, workbench & API config modals
 */
(function () {
  const projects = window.PORTFOLIO_PROJECTS || [];
  const skills = window.PORTFOLIO_SKILLS || [];

  let activeCategory = "All";
  let searchQuery = "";
  let backendStatus = null;

  // Render Skills
  const skillsGrid = document.getElementById("skillsGrid");
  skillsGrid.innerHTML = skills
    .map(
      (g) => `
      <div class="skill-group">
        <h3>${escapeHtml(g.group)}</h3>
        <div class="tag-list">
          ${g.items.map((item) => `<span class="tag">${escapeHtml(item)}</span>`).join("")}
        </div>
      </div>`
    )
    .join("");

  // Build Filter Tabs
  const categories = ["All", ...new Set(projects.map((p) => p.category))];
  const filterTabs = document.getElementById("filterTabs");
  filterTabs.innerHTML = categories
    .map(
      (cat) =>
        `<button type="button" class="filter-tab${cat === "All" ? " active" : ""}" role="tab" aria-selected="${cat === "All"}" data-category="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
    )
    .join("");

  filterTabs.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-tab");
    if (!btn) return;
    activeCategory = btn.dataset.category;
    filterTabs.querySelectorAll(".filter-tab").forEach((t) => {
      const isActive = t.dataset.category === activeCategory;
      t.classList.toggle("active", isActive);
      t.setAttribute("aria-selected", String(isActive));
    });
    renderProjects();
  });

  // Search
  const searchInput = document.getElementById("projectSearch");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  const resetFiltersBtn = document.getElementById("resetFiltersBtn");

  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value.trim().toLowerCase();
    clearSearchBtn.hidden = !searchQuery;
    renderProjects();
  });

  const resetAllFilters = () => {
    searchQuery = "";
    searchInput.value = "";
    clearSearchBtn.hidden = true;
    activeCategory = "All";
    filterTabs.querySelectorAll(".filter-tab").forEach((t) => {
      const isActive = t.dataset.category === "All";
      t.classList.toggle("active", isActive);
      t.setAttribute("aria-selected", String(isActive));
    });
    renderProjects();
  };

  clearSearchBtn.addEventListener("click", () => {
    searchQuery = "";
    searchInput.value = "";
    clearSearchBtn.hidden = true;
    renderProjects();
    searchInput.focus();
  });
  resetFiltersBtn.addEventListener("click", resetAllFilters);

  function getStatusMeta(project) {
    if (project.id === "landsure-digitize") {
      return { cls: "live", label: "Browser OCR Live" };
    }
    const online = Boolean(backendStatus && backendStatus.status === "ok");
    const hasKey = Boolean(backendStatus && backendStatus.gemini_configured);

    if (project.id === "nexora-ai") {
      return online
        ? { cls: "live", label: "Live · No Key" }
        : { cls: "pending", label: "Backend Offline" };
    }
    if (project.partialLive) {
      if (!online) return { cls: "pending", label: "Backend Offline" };
      return hasKey
        ? { cls: "live", label: "Fully Live" }
        : { cls: "partial", label: "Tools Live · Key Needed" };
    }
    if (!online) return { cls: "pending", label: "Deployment pending" };
    return hasKey
      ? { cls: "live", label: "Live · Gemini" }
      : { cls: "partial", label: "API Key Required" };
  }

  function renderProjects() {
    const grid = document.getElementById("projectsGrid");
    const empty = document.getElementById("projectsEmpty");
    const meta = document.getElementById("searchMeta");

    const matches = projects.filter((p) => {
      const catOk = activeCategory === "All" || p.category === activeCategory;
      if (!catOk) return false;
      if (!searchQuery) return true;
      const haystack = [
        p.name,
        p.id,
        p.subtitle,
        p.category,
        p.shortDescription,
        p.modelLabel,
        p.keywords,
        ...p.tech
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(searchQuery);
    });

    meta.textContent = `Showing ${matches.length} of ${projects.length} GitHub repositories${searchQuery ? ` for “${searchInput.value.trim()}”` : ""}`;

    if (!matches.length) {
      grid.innerHTML = "";
      empty.hidden = false;
      return;
    }

    empty.hidden = true;
    grid.innerHTML = matches
      .map((p) => {
        const status = getStatusMeta(p);
        const techHtml = p.tech.map((t) => `<span class="tech-chip">${escapeHtml(t)}</span>`).join("");
        const runButton = p.hasRunner
          ? `<button type="button" class="btn btn-primary btn-sm" data-run-id="${escapeHtml(p.id)}">${escapeHtml(p.runnerLabel)}</button>`
          : "";
        return `
        <article class="project-card" id="project-${escapeHtml(p.id)}">
          <div class="card-top">
            <div>
              <span class="card-category">${escapeHtml(p.category)}</span>
              <h3>${escapeHtml(p.name)}</h3>
              <p class="card-subtitle">${escapeHtml(p.subtitle)}</p>
            </div>
            <span class="status-badge ${status.cls}">${escapeHtml(status.label)}</span>
          </div>
          <p class="card-desc">${escapeHtml(p.shortDescription)}</p>
          <div class="io-box">
            <div class="io-row"><strong>Input</strong> ${escapeHtml(p.inputSpec)}</div>
            <div class="io-row"><strong>Output</strong> ${escapeHtml(p.outputSpec)}</div>
          </div>
          <div class="tech-row">${techHtml}</div>
          <div class="card-actions">
            ${runButton}
            <a href="${escapeHtml(p.repoUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">View Source Code</a>
          </div>
        </article>`;
      })
      .join("");
  }

  // Open Workbench Modal
  const wbBackdrop = document.getElementById("workbenchBackdrop");
  const wbModal = wbBackdrop.querySelector(".workbench-modal");
  const wbTitle = document.getElementById("workbenchTitle");
  const wbEyebrow = document.getElementById("workbenchEyebrow");
  const wbRepoLink = document.getElementById("workbenchRepoLink");
  const wbBody = document.getElementById("workbenchBody");
  const wbClose = document.getElementById("workbenchClose");

  document.getElementById("projectsGrid").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-run-id]");
    if (!btn) return;
    const project = projects.find((p) => p.id === btn.dataset.runId);
    if (!project) return;
    wbTitle.textContent = project.name;
    wbEyebrow.textContent = `${project.category} · ${project.modelLabel}`;
    wbRepoLink.href = project.repoUrl;
    window.ProjectWorkbench.render(project, wbBody, backendStatus);
    wbBackdrop.hidden = false;
    document.body.style.overflow = "hidden";
    wbModal.focus();
  });

  const closeWorkbench = () => {
    wbBackdrop.hidden = true;
    document.body.style.overflow = "";
  };
  wbClose.addEventListener("click", closeWorkbench);
  wbBackdrop.addEventListener("click", (e) => {
    if (e.target === wbBackdrop) closeWorkbench();
  });

  // Backend Health Check
  const backendDot = document.getElementById("backendDot");
  const backendStatusText = document.getElementById("backendStatusText");

  async function checkBackend() {
    const custom = (window.localStorage.getItem("portfolio_api_url") || "").trim();
    const host = window.location.hostname;
    const isLocal = host === "localhost" || host === "127.0.0.1";
    const candidates = [];

    if (custom) {
      candidates.push(custom.replace(/\/+$/, ""));
    } else if (window.PORTFOLIO_CONFIG.DEPLOYED_BACKEND_URL) {
      candidates.push(window.PORTFOLIO_CONFIG.DEPLOYED_BACKEND_URL.replace(/\/+$/, ""));
    } else if (host.endsWith("github.io")) {
      if (window.PORTFOLIO_CONFIG.FALLBACK_GITHUB_PAGES_BACKEND_URL) {
        candidates.push(window.PORTFOLIO_CONFIG.FALLBACK_GITHUB_PAGES_BACKEND_URL.replace(/\/+$/, ""));
      }
    } else {
      candidates.push(window.location.origin);
      if (isLocal) {
        const fallback = `${window.location.protocol}//${host}:${window.PORTFOLIO_CONFIG.LOCAL_BACKEND_PORT}`;
        if (fallback !== window.location.origin) candidates.push(fallback);
      }
    }

    if (!candidates.length) {
      backendStatus = null;
      backendDot.className = "status-indicator offline";
      backendStatusText.textContent = "Static mode · Configure Python API URL for backend projects";
      renderProjects();
      return;
    }

    backendDot.className = "status-indicator";
    backendStatusText.textContent = "Checking Python backend…";

    for (const base of candidates) {
      try {
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(`${base}/api/health`, { signal: controller.signal });
        clearTimeout(t);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        backendStatus = await res.json();
        window.PORTFOLIO_CONFIG._resolvedLocalBase = base;
        if (backendStatus.gemini_configured) {
          backendDot.className = "status-indicator online";
          backendStatusText.textContent = "Python backend online · GEMINI_API_KEY configured";
        } else {
          backendDot.className = "status-indicator partial";
          backendStatusText.textContent = "Python backend online · No-key tools live (GEMINI_API_KEY unset)";
        }
        renderProjects();
        return;
      } catch (_) {
        // try next candidate
      }
    }

    backendStatus = null;
    backendDot.className = "status-indicator offline";
    backendStatusText.textContent = "Python backend unreachable · Browser OCR still live";
    renderProjects();
  }

  // API URL Config Modal
  const apiBackdrop = document.getElementById("apiConfigBackdrop");
  const apiUrlInput = document.getElementById("apiUrlInput");
  document.getElementById("configureApiBtn").addEventListener("click", () => {
    apiUrlInput.value = window.localStorage.getItem("portfolio_api_url") || window.PORTFOLIO_CONFIG.DEPLOYED_BACKEND_URL || "";
    apiBackdrop.hidden = false;
  });
  document.getElementById("apiConfigClose").addEventListener("click", () => (apiBackdrop.hidden = true));
  apiBackdrop.addEventListener("click", (e) => {
    if (e.target === apiBackdrop) apiBackdrop.hidden = true;
  });
  document.getElementById("saveApiUrlBtn").addEventListener("click", () => {
    window.localStorage.setItem("portfolio_api_url", apiUrlInput.value.trim());
    apiBackdrop.hidden = true;
    checkBackend();
  });
  document.getElementById("resetApiUrlBtn").addEventListener("click", () => {
    window.localStorage.removeItem("portfolio_api_url");
    apiBackdrop.hidden = true;
    checkBackend();
  });

  // Escape closes modals
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!wbBackdrop.hidden) closeWorkbench();
      if (!apiBackdrop.hidden) apiBackdrop.hidden = true;
    }
  });

  // Resume PDF detection (never invents a fake PDF)
  async function checkResume() {
    const viewBtn = document.getElementById("viewResumeBtn");
    const dlBtn = document.getElementById("downloadResumeBtn");
    const msg = document.getElementById("resumeStatusMessage");
    const missingNote = document.getElementById("resumeMissingNote");
    const url = "./public/FINAL%20RESUME.pdf";

    try {
      const res = await fetch(url, { method: "HEAD" });
      if (!res.ok) throw new Error("not found");
      msg.innerHTML = "<code>FINAL RESUME.pdf</code> is available to view online or download as a PDF.";
      missingNote.hidden = true;
    } catch (_) {
      msg.innerHTML = "Official academic resume slot ready for <code>FINAL RESUME.pdf</code>.";
      missingNote.hidden = false;
      viewBtn.classList.add("btn-secondary");
      viewBtn.classList.remove("btn-primary");
      const guard = (e) => {
        e.preventDefault();
        missingNote.scrollIntoView({ behavior: "smooth", block: "center" });
      };
      viewBtn.addEventListener("click", guard);
      dlBtn.addEventListener("click", guard);
    }
  }

  // Mobile nav
  const navToggle = document.getElementById("navToggle");
  const primaryNav = document.getElementById("primaryNav");
  navToggle.addEventListener("click", () => {
    const open = primaryNav.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(open));
  });
  primaryNav.addEventListener("click", (e) => {
    if (e.target.tagName === "A") {
      primaryNav.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    }
  });

  // Copy email
  const copyBtn = document.getElementById("copyEmailBtn");
  const copyFeedback = document.getElementById("copyEmailFeedback");
  copyBtn.addEventListener("click", async () => {
    const email = "ishwaryabegumpet@gmail.com";
    try {
      await navigator.clipboard.writeText(email);
      copyFeedback.textContent = "Copied to clipboard.";
    } catch (_) {
      copyFeedback.textContent = email;
    }
    setTimeout(() => (copyFeedback.textContent = ""), 2500);
  });

  // Scroll reveal
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("visible"));
  }

  function escapeHtml(val) {
    return String(val ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));
  }

  renderProjects();
  checkBackend();
  checkResume();
})();
