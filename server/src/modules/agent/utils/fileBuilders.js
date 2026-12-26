import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import PDFDocument from "pdfkit";
import { getCloudinary } from "../../../config/cloudinary.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const TAMIL_FONT_PATH = path.resolve(
  __dirname,
  "../../../../assets/fonts/NotoSansTamil-Regular.ttf"
);

export function hasTamilFont() {
  return fs.existsSync(TAMIL_FONT_PATH);
}

const TAMIL_CHAR_REGEX = /[\u0B80-\u0BFF]/;

const SUBSCRIPT_MAP = {
  "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4",
  "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9",
  "₊": "+", "₋": "-", "₌": "=", "₍": "(", "₎": ")",
  "ₐ": "a", "ₑ": "e", "ₒ": "o", "ₓ": "x", "ₕ": "h",
  "ₖ": "k", "ₗ": "l", "ₘ": "m", "ₙ": "n", "ₚ": "p",
  "ₛ": "s", "ₜ": "t",
};

const SUPERSCRIPT_MAP = {
  "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4",
  "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9",
  "⁺": "+", "⁻": "-", "⁼": "=", "⁽": "(", "⁾": ")",
  "ⁿ": "n", "ⁱ": "i",
};

const SYMBOL_MAP = {
  "“": '"', "”": '"', "„": '"', "‟": '"',
  "‘": "'", "’": "'", "‚": "'", "′": "'", "″": '"',
  "–": "-", "—": "-", "−": "-", "‐": "-", "‑": "-", "‒": "-",
  "×": "x", "÷": "/", "·": ".", "•": "-", "∙": ".", "⋅": ".",
  "→": "->", "←": "<-", "↔": "<->", "⇒": "=>", "⇐": "<=", "⇌": "<=>",
  "≥": ">=", "≤": "<=", "≠": "!=", "≈": "~", "±": "+/-", "≡": "=",
  "∝": " proportional to ", "∞": "inf", "√": "sqrt", "°": " deg",
  "₹": "Rs. ", "…": "...", "\u00A0": " ",
  "α": "alpha", "β": "beta", "γ": "gamma", "Γ": "Gamma",
  "δ": "delta", "Δ": "Delta", "ε": "epsilon", "θ": "theta", "Θ": "Theta",
  "λ": "lambda", "Λ": "Lambda", "μ": "mu", "ν": "nu", "π": "pi",
  "ρ": "rho", "σ": "sigma", "Σ": "Sigma", "τ": "tau", "φ": "phi",
  "ω": "omega", "Ω": "Ohm", "η": "eta",
};

export function sanitizePdfText(input, { allowUnicode = false } = {}) {
  let text = String(input ?? "");
  if (!text) return "";

  text = text.replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, "");

  text = text.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱ]+/g, (run) => {
    const ascii = [...run].map((ch) => SUPERSCRIPT_MAP[ch] || ch).join("");
    return `^${ascii}`;
  });

  text = text.replace(/[₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓₕₖₗₘₙₚₛₜ]/g, (ch) => SUBSCRIPT_MAP[ch] || ch);

  text = text.replace(
    /[“”„‟‘’‚′″–—−‐‑‒×÷·•∙⋅→←↔⇒⇐⇌≥≤≠≈±≡∝∞√°₹…\u00A0αβγΓδΔεθΘλΛμνπρσΣτφωΩη]/g,
    (ch) => SYMBOL_MAP[ch] || ch
  );

  if (!allowUnicode) {
    text = text
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, "");
  } else {
    text = text.replace(/[^\x09\x0A\x0D\x20-\x7E\u0B80-\u0BFF]/g, "");
  }

  return text.replace(/[ \t]{2,}/g, (m) => (m.length >= 3 ? m : " "));
}

function sanitizeDocData(docData, allowUnicode) {
  const clean = (v) => sanitizePdfText(v, { allowUnicode });
  return {
    ...docData,
    title: clean(docData.title || "Nebula AI Document"),
    subtitle: docData.subtitle ? clean(docData.subtitle) : "",
    category: docData.category ? clean(docData.category) : "",
    conclusion: docData.conclusion ? clean(docData.conclusion) : "",
    stats: Array.isArray(docData.stats)
      ? docData.stats.map((st) => ({
          ...st,
          value: clean(st?.value ?? "—"),
          label: clean(st?.label ?? ""),
        }))
      : [],
    sections: Array.isArray(docData.sections)
      ? docData.sections.map((sec) => ({
          ...sec,
          heading: clean(sec?.heading || "Section"),
          body: sec?.body ? clean(sec.body) : "",
          callout: sec?.callout ? clean(sec.callout) : "",
          bullets: Array.isArray(sec?.bullets) ? sec.bullets.map(clean) : [],
          questions: Array.isArray(sec?.questions)
            ? sec.questions.map((q) => {
                if (typeof q === "string") return clean(q);
                return {
                  ...q,
                  number: q?.number != null ? clean(q.number) : "",
                  question: clean(q?.question || ""),
                  marks: q?.marks ? clean(q.marks) : "",
                  options: Array.isArray(q?.options) ? q.options.map(clean) : [],
                  answer: q?.answer ? clean(q.answer) : "",
                };
              })
            : [],
        }))
      : [],
  };
}

const require = createRequire(import.meta.url);
function getPptxConstructor() {
  const loaded = require("pptxgenjs");
  if (typeof loaded === "function") return loaded;
  if (typeof loaded?.default === "function") return loaded.default;
  throw new Error("Could not load PptxGenJS constructor.");
}

function coerceModelContent(raw) {
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) {
    return raw
      .map((part) => (typeof part === "string" ? part : part?.text || ""))
      .join("\n");
  }
  if (raw && typeof raw === "object" && typeof raw.text === "string") {
    return raw.text;
  }
  return String(raw || "");
}

function findOutermostJsonObject(text) {
  const start = text.indexOf("{");
  if (start === -1) return "";

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }

  const last = text.lastIndexOf("}");
  return last > start ? text.slice(start, last + 1) : "";
}

export function extractJsonObject(raw, diag = {}) {
  const rawText = coerceModelContent(raw).trim();
  const withoutThink = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const cleaned = withoutThink
    .replace(/```(?:json)?\s*/gi, "")
    .replace(/```/g, "")
    .trim();

  const tryParse = (candidate) => {
    try {
      return JSON.parse(candidate);
    } catch {
      const repaired = candidate.replace(/,\s*([}\]])/g, "$1");
      return JSON.parse(repaired);
    }
  };

  try {
    return tryParse(cleaned);
  } catch {
    const balanced = findOutermostJsonObject(cleaned);
    if (balanced) {
      try {
        return tryParse(balanced);
      } catch {
        // Fall through to safe diagnostic log and throw.
      }
    }

    const preview = rawText
      .replace(/\s+/g, " ")
      .replace(/(?:gsk|AIza)[A-Za-z0-9_-]{12,}/g, "[redacted]")
      .slice(0, 300);
    console.warn(
      `[json] parse failed (model=${diag.model || "unknown"}, finish_reason=${
        diag.finishReason || "unknown"
      }, len=${rawText.length}, preview=${JSON.stringify(preview)})`
    );
    throw new Error("Could not parse structured JSON output.");
  }
}

export function slugifyFileName(title, ext) {
  const safeExt = String(ext || "bin").replace(/^\.+/, "").toLowerCase();
  const base = String(title || "document")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "document";
  const suffix = crypto.randomBytes(2).toString("hex");
  return `nebula-ai-${base}-${suffix}.${safeExt}`;
}

const PDF_THEMES = {
  emerald: {
    coverBg: "#061918",
    coverText: "#f8fafc",
    coverSub: "#a7f3d0",
    accent: "#10b981",
    accentSoft: "#ecfdf5",
    heading: "#064e3b",
    body: "#1e293b",
    muted: "#64748b",
    cardBg: "#f0fdf9",
    cardBorder: "#99f6e4",
    calloutBg: "#ecfdf5",
    pageBg: "#ffffff",
  },
  ocean: {
    coverBg: "#0c192c",
    coverText: "#f8fafc",
    coverSub: "#bae6fd",
    accent: "#06b6d4",
    accentSoft: "#ecfeff",
    heading: "#0e7490",
    body: "#1e293b",
    muted: "#64748b",
    cardBg: "#f0f9ff",
    cardBorder: "#7dd3fc",
    calloutBg: "#ecfeff",
    pageBg: "#ffffff",
  },
  editorial: {
    coverBg: "#18181b",
    coverText: "#fafaf9",
    coverSub: "#fde68a",
    accent: "#d97706",
    accentSoft: "#fffbeb",
    heading: "#78350f",
    body: "#27272a",
    muted: "#71717a",
    cardBg: "#fffbeb",
    cardBorder: "#fcd34d",
    calloutBg: "#fef3c7",
    pageBg: "#ffffff",
  },
  minimal: {
    coverBg: "#f8fafc",
    coverText: "#0f172a",
    coverSub: "#059669",
    accent: "#10b981",
    accentSoft: "#f1f5f9",
    heading: "#0f172a",
    body: "#334155",
    muted: "#64748b",
    cardBg: "#f8fafc",
    cardBorder: "#cbd5e1",
    calloutBg: "#f0fdf4",
    pageBg: "#ffffff",
  },
};

export function buildPdfWithMeta(rawDocData = {}) {
  const themeKey = PDF_THEMES[rawDocData.theme] ? rawDocData.theme : "emerald";
  const theme = PDF_THEMES[themeKey];
  const isQuestionBank =
    rawDocData.docType === "question_bank" || rawDocData.docType === "study_guide";
  const tamilFontAvailable = hasTamilFont();
  const hasTamilChars = TAMIL_CHAR_REGEX.test(JSON.stringify(rawDocData));
  const shouldUseTamil = tamilFontAvailable && hasTamilChars;

  return new Promise((resolve, reject) => {
    const preDocTitle = sanitizePdfText(rawDocData.title || "Nebula AI Report", {
      allowUnicode: shouldUseTamil,
    });
    const doc = new PDFDocument({
      size: "A4",
      margin: 48,
      bufferPages: true,
      info: {
        Title: preDocTitle,
        Author: "Nebula AI",
      },
    });

    let useTamilFont = false;
    if (shouldUseTamil) {
      try {
        doc.registerFont("NebulaTamil", TAMIL_FONT_PATH);
        useTamilFont = true;
      } catch {
        useTamilFont = false;
      }
    }

    const docData = sanitizeDocData(rawDocData, useTamilFont);

    const fontRegular = useTamilFont ? "NebulaTamil" : "Helvetica";
    const fontBold = useTamilFont ? "NebulaTamil" : "Helvetica-Bold";
    const fontItalic = useTamilFont ? "NebulaTamil" : "Helvetica-Oblique";

    const chunks = [];
    let finalPageCount = 1;
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () =>
      resolve({ buffer: Buffer.concat(chunks), pageCount: finalPageCount })
    );
    doc.on("error", reject);

    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const margin = 48;
    const contentWidth = pageWidth - margin * 2;
    const footerBuffer = 56;
    const bottomLimit = pageHeight - doc.page.margins.bottom - footerBuffer;

    const ensureSpace = (needed = 76) => {
      if (doc.y + needed > bottomLimit) {
        doc.addPage();
        doc.y = margin;
      }
    };

    const coverHeight = isQuestionBank ? 132 : 162;
    doc.rect(0, 0, pageWidth, coverHeight).fill(theme.coverBg);
    doc.rect(0, coverHeight - 5, pageWidth, 5).fill(theme.accent);

    const category = String(
      docData.category || (isQuestionBank ? "EXAM QUESTION BANK" : "STUDY BRIEF")
    ).toUpperCase();
    doc
      .font(fontBold)
      .fontSize(9)
      .fillColor(theme.accent)
      .text(category, margin, 32, { width: contentWidth });

    doc
      .font(fontBold)
      .fontSize(isQuestionBank ? 19 : 22)
      .fillColor(theme.coverText)
      .text(String(docData.title || "Nebula AI Document"), margin, 50, {
        width: contentWidth,
      });

    if (docData.subtitle) {
      doc
        .font(fontRegular)
        .fontSize(10.5)
        .fillColor(theme.coverSub)
        .text(String(docData.subtitle), margin, Math.min(doc.y + 4, coverHeight - 44), {
          width: contentWidth,
        });
    }

    const dateStr = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    doc
      .font(fontRegular)
      .fontSize(8.5)
      .fillColor(theme.coverSub)
      .text(dateStr, margin, coverHeight - 24, { width: contentWidth });

    doc.y = coverHeight + 22;

    const stats = !isQuestionBank && Array.isArray(docData.stats)
      ? docData.stats.slice(0, 4)
      : [];
    if (stats.length > 0) {
      const gap = 10;
      const boxWidth = (contentWidth - gap * (stats.length - 1)) / stats.length;
      const boxHeight = 58;
      const topY = doc.y;

      stats.forEach((stat, idx) => {
        const x = margin + idx * (boxWidth + gap);
        doc
          .roundedRect(x, topY, boxWidth, boxHeight, 8)
          .fillAndStroke(theme.cardBg, theme.cardBorder);
        doc
          .font(fontBold)
          .fontSize(15)
          .fillColor(theme.heading)
          .text(String(stat.value || "—"), x + 10, topY + 12, {
            width: boxWidth - 20,
            lineBreak: false,
          });
        doc
          .font(fontRegular)
          .fontSize(8)
          .fillColor(theme.muted)
          .text(String(stat.label || ""), x + 10, topY + 34, {
            width: boxWidth - 20,
            height: 18,
          });
      });

      doc.y = topY + boxHeight + 20;
    }

    const sections = Array.isArray(docData.sections) ? docData.sections : [];
    sections.forEach((section, secIdx) => {
      if (isQuestionBank && secIdx > 0 && section.startNewPage) {
        doc.addPage();
        doc.y = margin;
      } else {
        ensureSpace(92);
      }

      const headerY = doc.y;
      doc.rect(margin, headerY + 2, 4, 16).fill(theme.accent);
      doc
        .font(fontBold)
        .fontSize(12.5)
        .fillColor(theme.heading)
        .text(String(section.heading || "Section"), margin + 12, headerY, {
          width: contentWidth - 12,
        });
      doc.y = Math.max(doc.y + 5, headerY + 23);

      if (section.body) {
        ensureSpace(40);
        doc
          .font(fontRegular)
          .fontSize(9.8)
          .fillColor(theme.body)
          .text(String(section.body), margin, doc.y, {
            width: contentWidth,
            lineGap: 2.5,
          });
        doc.moveDown(0.5);
      }

      const items = Array.isArray(section.questions) && section.questions.length > 0
        ? section.questions
        : null;

      if (items) {
        items.forEach((q, qi) => {
          const qText = typeof q === "string" ? q : `${q.number || qi + 1}. ${q.question || ""}`;
          const ansText = typeof q === "object" && q.answer ? String(q.answer) : "";
          const marks = typeof q === "object" && q.marks ? `[${q.marks}]` : "";
          const options = typeof q === "object" && Array.isArray(q.options) ? q.options : [];

          ensureSpace(ansText ? 48 : 30);
          const qy = doc.y;
          doc
            .font(fontBold)
            .fontSize(9.7)
            .fillColor(theme.body)
            .text(marks ? `${qText}  ${marks}` : qText, margin + 4, qy, {
              width: contentWidth - 8,
              lineGap: 2,
            });

          if (options.length > 0) {
            doc
              .font(fontRegular)
              .fontSize(9.2)
              .fillColor(theme.muted)
              .text(options.join("   |   "), margin + 14, doc.y + 1, {
                width: contentWidth - 18,
                lineGap: 2,
              });
          }

          if (ansText) {
            ensureSpace(22);
            doc
              .font(fontItalic)
              .fontSize(9.2)
              .fillColor(theme.heading)
              .text(`Hint / Key: ${ansText}`, margin + 14, doc.y + 1.5, {
                width: contentWidth - 18,
                lineGap: 2,
              });
          }

          doc.moveDown(isQuestionBank ? 0.5 : 0.35);
        });
      }

      const bullets = Array.isArray(section.bullets) ? section.bullets : [];
      bullets.forEach((item) => {
        ensureSpace(24);
        const by = doc.y;
        doc.circle(margin + 6, by + 5, 2.2).fill(theme.accent);
        doc
          .font(fontRegular)
          .fontSize(9.6)
          .fillColor(theme.body)
          .text(String(item), margin + 16, by, {
            width: contentWidth - 16,
            lineGap: 2.2,
          });
        doc.moveDown(0.32);
      });

      if (section.callout) {
        const calloutText = String(section.callout);
        doc.font(fontItalic).fontSize(9.4);
        const textH = doc.heightOfString(calloutText, { width: contentWidth - 28 });
        const boxH = textH + 18;
        ensureSpace(boxH + 12);
        const cy = doc.y + 3;
        doc.roundedRect(margin, cy, contentWidth, boxH, 6).fill(theme.calloutBg);
        doc.rect(margin, cy, 4, boxH).fill(theme.accent);
        doc
          .font(fontItalic)
          .fontSize(9.4)
          .fillColor(theme.heading)
          .text(calloutText, margin + 14, cy + 9, {
            width: contentWidth - 28,
            lineGap: 2,
          });
        doc.y = cy + boxH + 10;
      }

      if (secIdx < sections.length - 1 || docData.conclusion) {
        doc.moveDown(0.7);
      }
    });

    if (docData.conclusion) {
      const conclText = String(docData.conclusion);
      doc.font(fontRegular).fontSize(9.6);
      const textH = doc.heightOfString(conclText, { width: contentWidth - 28 });
      const boxH = textH + 36;
      ensureSpace(boxH + 14);
      const y = doc.y + 4;
      doc
        .roundedRect(margin, y, contentWidth, boxH, 8)
        .fillAndStroke(theme.cardBg, theme.accent);
      doc
        .font(fontBold)
        .fontSize(10.5)
        .fillColor(theme.heading)
        .text(isQuestionBank ? "Exam Tips & Revision Checklist" : "Key Takeaways", margin + 14, y + 10, {
          width: contentWidth - 28,
        });
      doc
        .font(fontRegular)
        .fontSize(9.5)
        .fillColor(theme.body)
        .text(conclText, margin + 14, y + 26, {
          width: contentWidth - 28,
          lineGap: 2.2,
        });
      doc.y = y + boxH + 8;
    }

    const range = doc.bufferedPageRange();
    finalPageCount = range.count;
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      const oldBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;

      const footerY = doc.page.height - 32;
      doc
        .moveTo(margin, footerY - 8)
        .lineTo(doc.page.width - margin, footerY - 8)
        .lineWidth(0.5)
        .strokeColor("#cbd5e1")
        .stroke();
      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#64748b")
        .text(
          `Generated by Nebula AI • Page ${i + 1} of ${range.count}`,
          margin,
          footerY,
          { width: contentWidth, align: "center", lineBreak: false }
        );

      doc.page.margins.bottom = oldBottom;
    }

    console.log(`[pdf] total pages: ${range.count}`);
    doc.end();
  });
}

export async function buildPdfBuffer(docData = {}) {
  const { buffer } = await buildPdfWithMeta(docData);
  return buffer;
}

const PPT_THEMES = {
  obsidian: {
    bg: "071314",
    card: "0F2426",
    cardAlt: "132D30",
    border: "1F4B4D",
    accent: "10B981",
    accent2: "14B8A6",
    text: "F1F5F9",
    muted: "94A3B8",
    badgeText: "6EE7B7",
  },
  midnight: {
    bg: "081224",
    card: "10203D",
    cardAlt: "152A4F",
    border: "25416E",
    accent: "06B6D4",
    accent2: "38BDF8",
    text: "F8FAFC",
    muted: "94A3B8",
    badgeText: "7DD3FC",
  },
  editorial: {
    bg: "141416",
    card: "202024",
    cardAlt: "27272C",
    border: "3F3F46",
    accent: "F59E0B",
    accent2: "FB923C",
    text: "FAFAF9",
    muted: "A1A1AA",
    badgeText: "FDE68A",
  },
  clean: {
    bg: "F8FAFC",
    card: "FFFFFF",
    cardAlt: "ECFDF5",
    border: "CBD5E1",
    accent: "10B981",
    accent2: "0D9488",
    text: "0F172A",
    muted: "475569",
    badgeText: "047857",
  },
};

function decorateSlide(slide, theme, index, total, title) {
  slide.background = { color: theme.bg };
  slide.addShape("rect", {
    x: 0,
    y: 0,
    w: 10,
    h: 0.08,
    fill: { color: theme.accent },
    line: { color: theme.accent },
  });
  if (title) {
    slide.addText(String(title), {
      x: 0.6,
      y: 0.35,
      w: 8.8,
      h: 0.55,
      fontSize: 22,
      bold: true,
      color: theme.text,
      fontFace: "Arial",
    });
  }
  slide.addText(`${index} / ${total}`, {
    x: 8.6,
    y: 5.2,
    w: 0.9,
    h: 0.25,
    fontSize: 9,
    color: theme.muted,
    align: "right",
    fontFace: "Arial",
  });
  slide.addText("Generated by Nebula AI", {
    x: 0.6,
    y: 5.2,
    w: 3.5,
    h: 0.25,
    fontSize: 9,
    color: theme.muted,
    fontFace: "Arial",
  });
}

export async function buildPptBuffer(deckData = {}) {
  const themeKey = PPT_THEMES[deckData.theme] ? deckData.theme : "obsidian";
  const theme = PPT_THEMES[themeKey];

  const PptxGenJS = getPptxConstructor();
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_16x9";
  pptx.author = "Nebula AI";
  pptx.title = deckData.title || "Nebula AI Deck";

  const contentSlides = Array.isArray(deckData.slides) ? deckData.slides : [];
  const totalSlides = contentSlides.length + 2;

  const titleSlide = pptx.addSlide();
  titleSlide.background = { color: theme.bg };
  titleSlide.addShape("rect", {
    x: 0,
    y: 0,
    w: 0.32,
    h: 5.625,
    fill: { color: theme.accent },
    line: { color: theme.accent },
  });
  titleSlide.addShape("rect", {
    x: 7.4,
    y: 0,
    w: 2.6,
    h: 5.625,
    fill: { color: theme.card },
    line: { color: theme.border, width: 1 },
  });
  titleSlide.addShape("roundRect", {
    x: 0.85,
    y: 1.15,
    w: 1.9,
    h: 0.36,
    fill: { color: theme.cardAlt },
    line: { color: theme.accent, width: 1 },
    rectRadius: 0.12,
  });
  titleSlide.addText(String(deckData.category || "NEBULA DECK").toUpperCase(), {
    x: 0.85,
    y: 1.15,
    w: 1.9,
    h: 0.36,
    fontSize: 9,
    bold: true,
    color: theme.badgeText,
    align: "center",
    valign: "middle",
    fontFace: "Arial",
  });
  titleSlide.addText(String(deckData.title || "Untitled Presentation"), {
    x: 0.85,
    y: 1.75,
    w: 6.1,
    h: 1.6,
    fontSize: 32,
    bold: true,
    color: theme.text,
    fontFace: "Arial",
    valign: "top",
  });
  if (deckData.subtitle) {
    titleSlide.addText(String(deckData.subtitle), {
      x: 0.85,
      y: 3.35,
      w: 5.9,
      h: 0.9,
      fontSize: 14,
      color: theme.muted,
      fontFace: "Arial",
    });
  }
  titleSlide.addText("Crafted with Nebula AI", {
    x: 7.7,
    y: 4.9,
    w: 2.0,
    h: 0.3,
    fontSize: 10,
    color: theme.badgeText,
    fontFace: "Arial",
  });

  contentSlides.forEach((s, idx) => {
    const slide = pptx.addSlide();
    const layout = String(s.layout || "bullets").toLowerCase();
    decorateSlide(slide, theme, idx + 2, totalSlides, s.title);

    if (s.subtitle) {
      slide.addText(String(s.subtitle), {
        x: 0.6,
        y: 0.88,
        w: 8.8,
        h: 0.32,
        fontSize: 11,
        color: theme.muted,
        fontFace: "Arial",
      });
    }

    const startY = s.subtitle ? 1.38 : 1.15;

    if (layout === "agenda") {
      const items = (s.items || s.bullets || []).slice(0, 4);
      const cols = Math.max(1, items.length);
      const gap = 0.25;
      const cardW = (8.8 - gap * (cols - 1)) / cols;
      items.forEach((item, i) => {
        const x = 0.6 + i * (cardW + gap);
        slide.addShape("roundRect", {
          x,
          y: startY + 0.15,
          w: cardW,
          h: 2.9,
          fill: { color: theme.card },
          line: { color: theme.border, width: 1 },
          rectRadius: 0.12,
        });
        slide.addText(`0${i + 1}`, {
          x: x + 0.2,
          y: startY + 0.4,
          w: cardW - 0.4,
          h: 0.6,
          fontSize: 26,
          bold: true,
          color: theme.accent,
          fontFace: "Arial",
        });
        slide.addText(String(typeof item === "string" ? item : item.title || item.label || ""), {
          x: x + 0.2,
          y: startY + 1.15,
          w: cardW - 0.4,
          h: 1.5,
          fontSize: 12,
          bold: true,
          color: theme.text,
          fontFace: "Arial",
        });
      });
    } else if (layout === "stats") {
      const stats = (s.stats || []).slice(0, 3);
      const cols = Math.max(1, stats.length);
      const gap = 0.3;
      const cardW = (8.8 - gap * (cols - 1)) / cols;
      stats.forEach((st, i) => {
        const x = 0.6 + i * (cardW + gap);
        slide.addShape("roundRect", {
          x,
          y: startY + 0.2,
          w: cardW,
          h: 2.8,
          fill: { color: theme.card },
          line: { color: theme.accent, width: 1.2 },
          rectRadius: 0.14,
        });
        slide.addText(String(st.value || "—"), {
          x: x + 0.2,
          y: startY + 0.75,
          w: cardW - 0.4,
          h: 0.9,
          fontSize: 34,
          bold: true,
          color: theme.accent,
          align: "center",
          fontFace: "Arial",
        });
        slide.addText(String(st.label || ""), {
          x: x + 0.2,
          y: startY + 1.8,
          w: cardW - 0.4,
          h: 0.8,
          fontSize: 12,
          color: theme.text,
          align: "center",
          fontFace: "Arial",
        });
      });
    } else if (layout === "comparison" || layout === "twocolumn") {
      const left = s.left || { heading: "Option A", bullets: (s.bullets || []).slice(0, 3) };
      const right = s.right || { heading: "Option B", bullets: (s.bullets || []).slice(3, 6) };
      [left, right].forEach((col, i) => {
        const x = i === 0 ? 0.6 : 5.15;
        slide.addShape("roundRect", {
          x,
          y: startY,
          w: 4.25,
          h: 3.45,
          fill: { color: i === 0 ? theme.card : theme.cardAlt },
          line: { color: i === 0 ? theme.border : theme.accent, width: 1 },
          rectRadius: 0.12,
        });
        slide.addText(String(col.heading || ""), {
          x: x + 0.25,
          y: startY + 0.25,
          w: 3.75,
          h: 0.45,
          fontSize: 15,
          bold: true,
          color: theme.badgeText,
          fontFace: "Arial",
        });
        const list = (col.bullets || []).map((b) => ({
          text: String(b),
          options: { bullet: true, color: theme.text, fontSize: 11.5 },
        }));
        if (list.length > 0) {
          slide.addText(list, {
            x: x + 0.25,
            y: startY + 0.85,
            w: 3.75,
            h: 2.35,
            valign: "top",
            paraSpaceAfter: 8,
            fontFace: "Arial",
          });
        }
      });
    } else if (layout === "timeline") {
      const steps = (s.steps || s.bullets || []).slice(0, 4);
      const cols = Math.max(1, steps.length);
      const stepW = 8.8 / cols;
      slide.addShape("rect", {
        x: 1.0,
        y: startY + 1.05,
        w: 8.0,
        h: 0.06,
        fill: { color: theme.accent },
        line: { color: theme.accent },
      });
      steps.forEach((step, i) => {
        const cx = 0.6 + i * stepW + stepW / 2;
        const label = typeof step === "string" ? step : step.title || step.label || "";
        const desc = typeof step === "object" && step.detail ? String(step.detail) : "";
        slide.addShape("ellipse", {
          x: cx - 0.28,
          y: startY + 0.8,
          w: 0.56,
          h: 0.56,
          fill: { color: theme.accent },
          line: { color: theme.bg, width: 2 },
        });
        slide.addText(String(i + 1), {
          x: cx - 0.28,
          y: startY + 0.8,
          w: 0.56,
          h: 0.56,
          fontSize: 13,
          bold: true,
          color: "FFFFFF",
          align: "center",
          valign: "middle",
          fontFace: "Arial",
        });
        slide.addText(String(label), {
          x: cx - stepW / 2 + 0.12,
          y: startY + 1.6,
          w: stepW - 0.24,
          h: 0.65,
          fontSize: 11.5,
          bold: true,
          color: theme.text,
          align: "center",
          fontFace: "Arial",
        });
        if (desc) {
          slide.addText(desc, {
            x: cx - stepW / 2 + 0.12,
            y: startY + 2.3,
            w: stepW - 0.24,
            h: 0.9,
            fontSize: 9.5,
            color: theme.muted,
            align: "center",
            fontFace: "Arial",
          });
        }
      });
    } else {
      slide.addShape("roundRect", {
        x: 0.6,
        y: startY,
        w: 8.8,
        h: 3.45,
        fill: { color: theme.card },
        line: { color: theme.border, width: 1 },
        rectRadius: 0.12,
      });
      slide.addShape("rect", {
        x: 0.6,
        y: startY,
        w: 0.1,
        h: 3.45,
        fill: { color: theme.accent },
        line: { color: theme.accent },
      });
      const bullets = (s.bullets || []).slice(0, 6).map((b) => ({
        text: String(b),
        options: { bullet: true, color: theme.text, fontSize: 13 },
      }));
      if (bullets.length > 0) {
        slide.addText(bullets, {
          x: 0.95,
          y: startY + 0.35,
          w: 8.15,
          h: 2.8,
          valign: "top",
          paraSpaceAfter: 10,
          fontFace: "Arial",
        });
      }
    }

    if (s.speakerNotes) {
      slide.addNotes(String(s.speakerNotes));
    }
  });

  const closingSlide = pptx.addSlide();
  decorateSlide(closingSlide, theme, totalSlides, totalSlides, "");
  closingSlide.addText(String(deckData.closing?.title || "Next Steps"), {
    x: 0.85,
    y: 1.5,
    w: 8.3,
    h: 0.8,
    fontSize: 30,
    bold: true,
    color: theme.text,
    align: "center",
    fontFace: "Arial",
  });
  closingSlide.addText(
    String(
      deckData.closing?.subtitle ||
        "Thank you for exploring this deck generated by Nebula AI."
    ),
    {
      x: 1.4,
      y: 2.5,
      w: 7.2,
      h: 0.9,
      fontSize: 14,
      color: theme.muted,
      align: "center",
      fontFace: "Arial",
    }
  );
  closingSlide.addShape("rect", {
    x: 4.1,
    y: 3.65,
    w: 1.8,
    h: 0.08,
    fill: { color: theme.accent },
    line: { color: theme.accent },
  });

  const buffer = await pptx.write({ outputType: "nodebuffer" });
  return Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
}

export function uploadBufferToCloudinary(
  buffer,
  folder = "nebula-ai/pdfs",
  fileName = "asset",
  resourceType = "raw",
  timeoutMs = 15000
) {
  const cloudinary = getCloudinary();
  const normalizedFolder = folder.startsWith("nebula-ai/")
    ? folder
    : `nebula-ai/${folder.replace(/^\/+/, "")}`;

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn(value);
    };

    const timer = setTimeout(() => {
      finish(reject, new Error(`Cloudinary upload timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    try {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: normalizedFolder,
          public_id: fileName,
          resource_type: resourceType,
          overwrite: true,
        },
        (err, result) => {
          if (err) return finish(reject, err);
          if (!result?.secure_url) {
            return finish(reject, new Error("Cloudinary returned no secure_url."));
          }
          return finish(resolve, {
            url: result.secure_url,
            publicId: result.public_id,
            bytes: result.bytes || buffer.length,
          });
        }
      );

      uploadStream.on("error", (streamErr) => {
        finish(reject, streamErr);
      });

      uploadStream.end(buffer);
    } catch (syncErr) {
      finish(reject, syncErr);
    }
  });
}
