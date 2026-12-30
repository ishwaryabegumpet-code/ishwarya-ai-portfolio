/**
 * Runtime configuration for the portfolio frontend.
 *
 * When deploying the static frontend to GitHub Pages and the Python backend
 * to Render, replace `DEPLOYED_BACKEND_URL` with your real Render service URL
 * (for example: "https://ishwarya-portfolio-api.onrender.com").
 *
 * Leave empty ("") for local development: the frontend automatically connects
 * to http://<current-host>:5000 when served on localhost/127.0.0.1.
 */
window.PORTFOLIO_CONFIG = {
  // Points to the live Google Cloud Run backend by default.
  // Replace with your Render backend URL if you later deploy backend/ to Render.
  DEPLOYED_BACKEND_URL: "https://ishwarya-portfolio-233656717083.asia-southeast1.run.app",
  FALLBACK_GITHUB_PAGES_BACKEND_URL: "https://ishwarya-portfolio-233656717083.asia-southeast1.run.app",
  LOCAL_BACKEND_PORT: 5000,
  RESUME_PDF_PATH: "./public/FINAL RESUME.pdf",
  _resolvedLocalBase: null,
  getApiBaseUrl() {
    const custom = (window.localStorage.getItem("portfolio_api_url") || "").trim();
    if (custom) return custom.replace(/\/+$/, "");
    if (this.DEPLOYED_BACKEND_URL) return this.DEPLOYED_BACKEND_URL.replace(/\/+$/, "");
    if (this._resolvedLocalBase !== null) return this._resolvedLocalBase;
    const host = window.location.hostname;
    if (host.endsWith("github.io")) return this.FALLBACK_GITHUB_PAGES_BACKEND_URL.replace(/\/+$/, "");
    return window.location.origin;
  }
};
