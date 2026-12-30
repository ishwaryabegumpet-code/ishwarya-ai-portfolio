/**
 * Real browser-side OCR + field extraction faithfully extracted from
 * `landsure-digitize/src/components/landsure-app.tsx`.
 *
 * Uses Tesseract.js v7 loaded dynamically from jsDelivr CDN ONLY when the user
 * clicks "Run Image OCR" on a real uploaded JPG/JPEG/PNG image.
 * No fabricated results, no mock confidence scores, no PDF OCR claims.
 */
window.LandSureOCR = {
  FIELDS: [
    ["owner_name", "Owner Name"],
    ["survey_number", "Survey / Khasra No."],
    ["khata_number", "Khata / Khatauni No."],
    ["land_area", "Land Area"],
    ["village", "Village"],
    ["tehsil", "Tehsil"],
    ["district", "District"],
    ["classification", "Classification / Land Type"]
  ],

  async computeSha256(file) {
    const buffer = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  },

  extractFieldsFromText(text) {
    // Exact regex extraction patterns from landsure-digitize/src/components/landsure-app.tsx
    const extract = (patterns) => {
      for (const p of patterns) {
        const found = text.match(p);
        if (found && found[1]) return found[1].trim().slice(0, 500);
      }
      return "";
    };

    return {
      owner_name: extract([/(?:owner(?:'s)? name|landholder|pattadar)\s*[:\-]\s*([^\n]+)/i]),
      survey_number: extract([/(?:survey|khasra)(?:\s*(?:no\.?|number))?\s*[:\-#]\s*([\w/\-]+)/i]),
      khata_number: extract([/(?:khata|khatauni)(?:\s*(?:no\.?|number))?\s*[:\-#]\s*([\w/\-]+)/i]),
      land_area: extract([/(?:land\s*)?area\s*[:\-]\s*([^\n]+)/i]),
      village: extract([/village\s*[:\-]\s*([^\n]+)/i]),
      tehsil: extract([/tehsil\s*[:\-]\s*([^\n]+)/i]),
      district: extract([/district\s*[:\-]\s*([^\n]+)/i]),
      classification: extract([/(?:classification|land type)\s*[:\-]\s*([^\n]+)/i])
    };
  },

  async loadTesseract() {
    if (window.Tesseract && window.Tesseract.createWorker) {
      return window.Tesseract;
    }
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@7/dist/tesseract.min.js";
      script.crossOrigin = "anonymous";
      script.onload = () => {
        if (window.Tesseract && window.Tesseract.createWorker) {
          resolve(window.Tesseract);
        } else {
          reject(new Error("Tesseract.js loaded without createWorker."));
        }
      };
      script.onerror = () =>
        reject(new Error("Could not load Tesseract.js from CDN. Check your internet connection."));
      document.head.appendChild(script);
    });
  },

  async runImageOcr(file, onProgress) {
    const allowed = ["image/jpeg", "image/png"];
    if (!allowed.includes(file.type)) {
      throw new Error(
        file.type === "application/pdf"
          ? "PDF OCR is not configured in LandSure AI. Please upload a JPG, JPEG, or PNG image."
          : "Unsupported file type. Choose a JPG, JPEG, or PNG image under 10 MB."
      );
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new Error("File exceeds the 10 MB limit.");
    }

    onProgress && onProgress("Computing SHA-256 integrity hash…");
    const sha256 = await this.computeSha256(file);

    onProgress && onProgress("Loading Tesseract.js English OCR engine…");
    const Tesseract = await this.loadTesseract();
    const worker = await Tesseract.createWorker("eng");

    let text = "";
    try {
      onProgress && onProgress("Recognizing text locally in your browser…");
      const result = await worker.recognize(file);
      text = result.data.text || "";
    } finally {
      await worker.terminate();
    }

    const fields = this.extractFieldsFromText(text);
    return {
      filename: file.name,
      file_size: file.size,
      sha256,
      raw_text: text,
      fields
    };
  }
};
