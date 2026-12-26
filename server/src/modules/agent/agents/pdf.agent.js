import { SystemMessage, HumanMessage } from "@langchain/core/messages";
import {
  FALLBACK_GROQ_MODEL,
  getGroqLLM,
  getGroqModelName,
  isRateLimitError,
  isReasoningParamError,
} from "../../../config/llmModels.js";
import {
  isCloudinaryConfigured,
} from "../../../config/cloudinary.js";
import {
  buildPdfWithMeta,
  extractJsonObject,
  hasTamilFont,
  slugifyFileName,
  TAMIL_FONT_PATH,
  uploadBufferToCloudinary,
} from "../utils/fileBuilders.js";

const PDF_MIME = "application/pdf";
const UPLOAD_TIMEOUT_MS = 15000;
const MAX_DATA_URL_BYTES = 2 * 1024 * 1024;

function parseTargetPages(prompt) {
  const match = String(prompt || "").match(/(\d{1,2})\s*[- ]?\s*pages?\b/i);
  if (!match) return 2;
  const num = Number(match[1]);
  if (!Number.isFinite(num) || num < 1) return 2;
  return Math.min(10, num);
}

function detectDocType(prompt) {
  const p = String(prompt || "").toLowerCase();
  if (
    /\b(question|questions|important|exam|public|mcq|quiz|notes|syllabus|answer|marks|10th|11th|12th|study|revision|model paper|sample paper)\b/i.test(
      p
    )
  ) {
    return "question_bank";
  }
  return "report";
}

const SUBJECT_RULES = [
  { name: "Social Science", pattern: /\bsocial\s+science\b/gi },
  { name: "Computer Science", pattern: /\bcomputer\s+science\b/gi },
  { name: "Tamil", pattern: /\btamil\b/gi },
  { name: "English", pattern: /\benglish\b/gi },
  { name: "Mathematics", pattern: /\b(?:mathematics|maths|math)\b/gi },
  { name: "Physics", pattern: /\bphysics\b/gi },
  { name: "Chemistry", pattern: /\bchemistry\b/gi },
  { name: "Biology", pattern: /\bbiology\b/gi },
  { name: "Botany", pattern: /\bbotany\b/gi },
  { name: "Zoology", pattern: /\bzoology\b/gi },
  { name: "Accountancy", pattern: /\baccountancy\b/gi },
  { name: "Commerce", pattern: /\bcommerce\b/gi },
  { name: "Economics", pattern: /\beconomics\b/gi },
  { name: "History", pattern: /\bhistory\b/gi },
  { name: "Geography", pattern: /\bgeography\b/gi },
  { name: "Civics", pattern: /\bcivics\b/gi },
  { name: "Science", pattern: /\bscience\b/gi },
];

const QUICK_SUBJECT_SUGGESTIONS = [
  "Tamil",
  "English",
  "Maths",
  "Physics",
  "Chemistry",
  "Computer Science",
  "Commerce",
  "Economics",
];

function stripExclusionClauses(text) {
  return String(text || "")
    .replace(/\([^)]*\b(?:do\s+not|don't|dont|never|without|exclude|excluding|except|avoid|no)\b[^)]*\)/gi, " ")
    .replace(
      /\b(?:do\s+not\s+include|don't\s+include|dont\s+include|exclude|excluding|except|without|avoid|not\s+from)\b[^.\n;]*/gi,
      " "
    );
}

function matchSubjectsInText(text) {
  let working = String(text || "")
    .replace(/\btamil\s*nadu\b/gi, " ")
    .replace(/\btn\s*(?:state\s*)?board\b/gi, " ")
    .replace(/\btamil\s*medium\b/gi, " ")
    .replace(/\benglish\s*medium\b/gi, " ");

  const found = [];
  for (const rule of SUBJECT_RULES) {
    if (rule.pattern.test(working)) {
      found.push(rule.name);
      working = working.replace(rule.pattern, " ");
    }
    rule.pattern.lastIndex = 0;
  }
  return found;
}

function extractSubjects(prompt) {
  const raw = String(prompt || "");
  const explicitMatch = raw.match(/\bsubject\s*:\s*([^.\n(;]+)/i);
  if (explicitMatch) {
    const cleanedExplicit = stripExclusionClauses(explicitMatch[1]);
    const explicitFound = matchSubjectsInText(cleanedExplicit);
    if (explicitFound.length > 0) return explicitFound;
  }
  return matchSubjectsInText(stripExclusionClauses(raw));
}

function hasClassOrBoardContext(prompt) {
  return /\b(9th|10th|11th|12th|sslc|hsc|plus\s*two|plus\s*one|cbse|icse|state\s*board|tn\s*board|tn|tamil\s*nadu|public\s*exam|board\s*exam|model\s*paper|sample\s*paper)\b/i.test(
    String(prompt || "")
  );
}

function extractClassBoardLabel(prompt) {
  const parts = [];
  const p = String(prompt || "");
  const grade = p.match(/\b(9th|10th|11th|12th|sslc|hsc|plus\s*two|plus\s*one)\b/i);
  if (grade) parts.push(grade[1]);
  if (/\b(tamil\s*nadu|tn\s*board|tn\s*state\s*board|\btn\b)/i.test(p)) {
    parts.push("TN Board");
  } else if (/\bcbse\b/i.test(p)) {
    parts.push("CBSE");
  } else if (/\bicse\b/i.test(p)) {
    parts.push("ICSE");
  } else if (/\bstate\s*board\b/i.test(p)) {
    parts.push("State Board");
  }
  return parts.join(" ").trim();
}

function formatSubjectList(subjects) {
  if (subjects.length === 0) return "";
  if (subjects.length === 1) return subjects[0];
  if (subjects.length === 2) return `${subjects[0]} & ${subjects[1]}`;
  return `${subjects.slice(0, -1).join(", ")} & ${subjects[subjects.length - 1]}`;
}

function buildSubjectLockDirective({ subjects, classBoardLabel, fontReady }) {
  if (!subjects || subjects.length === 0) return "";

  const lockedSubject = formatSubjectList(subjects);
  const contextText = classBoardLabel
    ? `${classBoardLabel} context from user prompt`
    : "Class/Board context from user prompt";

  const requestedSet = new Set(subjects.map((s) => s.toLowerCase()));
  const forbiddenBase = [
    "Social Science",
    "History",
    "Geography",
    "Civics",
    "World Wars",
    "Temples/Dynasties",
    "Physics",
    "Chemistry",
    "Biology",
    "Tamil",
    "English",
    "Mathematics",
    "Computer Science",
    "Commerce",
    "Economics",
    "Accountancy",
  ].filter((item) => {
    const low = item.toLowerCase();
    if (requestedSet.has(low)) return false;
    if (low === "world wars" || low === "temples/dynasties") {
      return !requestedSet.has("history") && !requestedSet.has("social science");
    }
    return true;
  });

  const tamilRule =
    requestedSet.has("tamil") && !fontReady
      ? "\nTAMIL SUBJECT FALLBACK RULE: Generate strictly Tamil subject questions (prose/urainadai, poetry/seyyul, grammar/ilakkanam, Thirukkural, literature, non-detailed/thunaipadam) in clean readable English/transliteration. ZERO Social Science, History, Physics, Chemistry, or other subjects."
      : "";

  return `STRICT SUBJECT LOCK: Generate content EXCLUSIVELY for ${lockedSubject} (${contextText}).
FORBIDDEN: Do NOT include questions from ${forbiddenBase.join(", ")}, or any other subject unless the user explicitly requested it.
ACCURACY RULE: Stick strictly to standard textbook concepts; do NOT invent doubtful facts. Double-check that every MCQ has exactly ONE unambiguously correct option matching the answer key.
ASCII FORMULA RULE: Write formulas with plain ASCII characters (e.g., CH3-R, H2SO4, x^2, 10^-3, ->) instead of Unicode subscripts/superscripts.${tamilRule}`;
}

function ensureSubjectInTitle(title, subjects, classBoardLabel) {
  const cleanTitle = String(title || "").trim();
  if (!subjects || subjects.length === 0) return cleanTitle.slice(0, 68);
  const lower = cleanTitle.toLowerCase();
  const hasAnySubject = subjects.some((s) => {
    const sl = s.toLowerCase();
    if (sl === "mathematics") return /\b(math|maths|mathematics)\b/.test(lower);
    if (sl === "tamil") {
      const stripped = lower.replace(/\btamil\s*nadu\b/g, " ");
      return /\btamil\b/.test(stripped);
    }
    return lower.includes(sl);
  });
  if (hasAnySubject) return cleanTitle.slice(0, 68);
  const subjectText = formatSubjectList(subjects);
  const prefix = classBoardLabel ? `${classBoardLabel} ${subjectText}` : subjectText;
  return `${prefix} - ${cleanTitle || "Important Questions"}`.slice(0, 68);
}

function buildLanguageDirective({ isTamilSubject, hasTamilScript, fontReady, replyLanguage }) {
  if ((isTamilSubject || hasTamilScript) && !fontReady) {
    return "IMPORTANT FONT RULE: Write cleanly in readable English / Tanglish transliteration (NO Tamil Unicode script characters) because a Tamil TTF font is not installed on the server yet. Keep every question crystal clear for Tamil Nadu students.";
  }
  if (replyLanguage === "ta") return "Write cleanly in Tamil script.";
  if (replyLanguage === "tanglish") return "Write in friendly, natural Tanglish (Tamil in English letters).";
  if (replyLanguage === "en") return "Write in clear, easy-to-read English.";
  return "Mirror the user's language naturally (or readable English/Tanglish when Tamil fonts are unavailable).";
}

async function invokeGroqWithModel({ model, messages, maxTokens, timeoutMs }) {
  const withTimeout = (promise) =>
    Promise.race([
      promise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(`Groq PDF chunk timed out after ${timeoutMs}ms`)), timeoutMs)
      ),
    ]);

  try {
    const llm = getGroqLLM({ model, temperature: 0.35, maxTokens, timeout: timeoutMs });
    return await withTimeout(llm.invoke(messages));
  } catch (err) {
    if (isReasoningParamError(err)) {
      const plain = getGroqLLM({
        model,
        temperature: 0.35,
        maxTokens,
        timeout: timeoutMs,
        skipReasoningParams: true,
      });
      return await withTimeout(plain.invoke(messages));
    }
    throw err;
  }
}

async function invokeGroqChunk({ systemPrompt, userPrompt, maxTokens = 2200 }) {
  const primaryModel = getGroqModelName();
  const messages = [
    new SystemMessage(systemPrompt),
    new HumanMessage(userPrompt),
  ];

  const modelsToTry =
    primaryModel === FALLBACK_GROQ_MODEL
      ? [primaryModel]
      : [primaryModel, FALLBACK_GROQ_MODEL];

  let lastErr = null;
  for (let i = 0; i < modelsToTry.length; i += 1) {
    const model = modelsToTry[i];
    const start = Date.now();
    try {
      const res = await invokeGroqWithModel({
        model,
        messages,
        maxTokens,
        timeoutMs: 28000,
      });
      const parsed = extractJsonObject(res?.content);
      console.log(`[pdf] chunk ok (${model}, ${Date.now() - start}ms)`);
      return { parsed, modelUsed: model };
    } catch (err) {
      lastErr = err;
      console.warn(
        `[pdf] model ${model} failed (${Date.now() - start}ms):`,
        err?.message || err
      );
    }
  }
  throw lastErr || new Error("Groq PDF generation failed.");
}

export async function pdfAgentNode(state) {
  const prompt = String(state.prompt || "").trim();
  const targetPages = parseTargetPages(prompt);
  const docType = detectDocType(prompt);
  const subjects = extractSubjects(prompt);
  const lockedSubject = formatSubjectList(subjects);
  const classBoardContext = hasClassOrBoardContext(prompt);
  const classBoardLabel = extractClassBoardLabel(prompt);
  const isTamilSubject = subjects.some((s) => s.toLowerCase() === "tamil");
  const hasTamilScript = /[\u0B80-\u0BFF]/.test(prompt);
  const fontReady = hasTamilFont();
  const replyLanguage = state.replyLanguage || "auto";

  console.log(
    `[pdf] Tamil font ${fontReady ? "found" : "missing"} at ${TAMIL_FONT_PATH}`
  );
  if (lockedSubject) {
    console.log(`[pdf] lockedSubject="${lockedSubject}" targetPages=${targetPages} docType=${docType}`);
  }

  if (docType === "question_bank" && classBoardContext && subjects.length === 0) {
    const label = classBoardLabel || "your exam";
    const suggestions = QUICK_SUBJECT_SUGGESTIONS.slice(0, 4).map(
      (subj) => `${label} ${subj} important questions PDF`
    );
    return {
      aiResponse: `### Which subject do you want for ${label}?\n\nYou asked for **${label}** important questions, but didn't mention a specific subject yet — so I didn't want to guess and mix up the wrong topics!\n\nPick one (or type any subject) and I'll generate a focused, accurate PDF right away:\n\n- ${QUICK_SUBJECT_SUGGESTIONS.join("\n- ")}\n\n*No credits were used.*`,
      fileDownload: null,
      followUps: suggestions,
      modelUsed: "pdf-needs-subject",
      isStub: true,
    };
  }

  const subjectLockRule = buildSubjectLockDirective({
    subjects,
    classBoardLabel,
    fontReady,
  });

  if (isTamilSubject && !fontReady) {
    console.warn(
      `[pdf] Tamil subject requested without NotoSansTamil-Regular.ttf at ${TAMIL_FONT_PATH}. Generating strictly Tamil subject questions in clean English/transliteration.`
    );
  }

  const langRule = buildLanguageDirective({
    isTamilSubject,
    hasTamilScript,
    fontReady,
    replyLanguage,
  });
  const antiShrinkRule =
    "CRITICAL: Even if tone/vibe is concise or friendly, DO NOT shorten or omit the requested page count, question count, or section depth.";

  const defaultTitle = lockedSubject
    ? `${classBoardLabel ? `${classBoardLabel} ` : ""}${lockedSubject} - ${
        docType === "question_bank" ? "Important Questions" : "Study Guide"
      }`.slice(0, 68)
    : prompt.slice(0, 56);

  let docData = {
    title: defaultTitle,
    subtitle:
      docType === "question_bank"
        ? `${lockedSubject ? `${lockedSubject} • ` : ""}Target: ${targetPages} pages • Study & Exam Preparation`
        : "Prepared by Nebula AI",
    category:
      docType === "question_bank"
        ? lockedSubject
          ? `${lockedSubject.toUpperCase()} QUESTION BANK`
          : "EXAM QUESTION BANK"
        : "EXECUTIVE BRIEF",
    docType,
    theme: docType === "question_bank" ? "minimal" : "emerald",
    stats: [],
    sections: [],
    conclusion: "",
    followUps: [],
  };

  let modelUsed = getGroqModelName();

  try {
    if (docType === "question_bank" && targetPages >= 4) {
      const chunkPlan = [
        {
          label: "Part I (1-Mark MCQs)",
          detail: "Include 12 real 1-mark MCQs with 4 short options and a concise answer key.",
          startNewPage: false,
        },
        {
          label: "Part II (2-Mark Short Answer Questions)",
          detail: "Include 10 real 2-mark important questions with short 1-line key hints.",
          startNewPage: true,
        },
        {
          label: "Part III (3-Mark Structured Questions)",
          detail: "Include 8 real 3-mark important exam questions with concise answer points.",
          startNewPage: true,
        },
        {
          label: "Part IV (5-Mark Long Essay Questions) & Revision Tips",
          detail: "Include 5-6 detailed 5-mark important questions with brief outline hints, plus a short Exam Revision Checklist in conclusion.",
          startNewPage: true,
        },
      ];

      for (let i = 0; i < chunkPlan.length; i += 1) {
        const chunk = chunkPlan[i];
        const sys = `You are Nebula AI's expert teacher and exam paper creator.
${subjectLockRule ? `${subjectLockRule}\n` : ""}Return ONLY valid JSON (no markdown fences, no extra prose):
{
  ${i === 0 ? `"title": "Clear title including subject name (max 64 chars)", "subtitle": "Helpful subtitle",` : ""}
  "sections": [
    {
      "heading": "${chunk.label}",
      "body": "Optional 1-line instruction for students",
      "questions": [
        { "number": "1", "question": "Real substantive question", "marks": "1 Mark", "options": ["(a) ...", "(b) ...", "(c) ...", "(d) ..."], "answer": "Short answer or key hint" }
      ],
      "bullets": []
    }
  ]${i === chunkPlan.length - 1 ? `, "conclusion": "Warm exam preparation tips & revision checklist", "followUps": ["Explain Part II simpler", "Tanglish-la sollu", "Quiz me on Part I"]` : ""}
}
${langRule}
${antiShrinkRule}
Do NOT generate corporate KPI cards or executive summaries. Generate genuine study/exam questions!`;

        try {
          const { parsed, modelUsed: usedModel } = await invokeGroqChunk({
            systemPrompt: sys,
            userPrompt: `User request: "${prompt}"\n${subjectLockRule ? `${subjectLockRule}\n` : ""}Generate ONLY: ${chunk.label}.\n${chunk.detail}`,
            maxTokens: 2200,
          });
          modelUsed = usedModel;
          if (i === 0) {
            if (parsed.title) docData.title = ensureSubjectInTitle(parsed.title, subjects, classBoardLabel);
            if (parsed.subtitle) docData.subtitle = String(parsed.subtitle).slice(0, 120);
          }
          if (Array.isArray(parsed.sections)) {
            parsed.sections.forEach((sec, sIdx) => {
              docData.sections.push({
                ...sec,
                startNewPage: chunk.startNewPage && sIdx === 0,
              });
            });
          }
          if (parsed.conclusion) docData.conclusion = String(parsed.conclusion);
          if (Array.isArray(parsed.followUps)) docData.followUps = parsed.followUps;
        } catch (chunkErr) {
          console.warn(`[pdf] chunk ${i + 1} skipped:`, chunkErr?.message || chunkErr);
          if (i === 0) throw chunkErr;
          break;
        }
      }
    } else if (targetPages >= 4) {
      const reportChunks = [
        "Sections 1-2: Introduction, Context & Core Foundations (deep detail, real examples)",
        "Sections 3-4: Detailed Analysis, Frameworks & Practical Applications",
        "Sections 5-6: Case Studies, Step-by-Step Guide & Key Takeaways conclusion",
      ];

      for (let i = 0; i < reportChunks.length; i += 1) {
        const sys = `You are Nebula AI's thoughtful author building a thorough ${targetPages}-page PDF.
${subjectLockRule ? `${subjectLockRule}\n` : ""}Return ONLY valid JSON:
{
  ${i === 0 ? `"title": "Clear title", "subtitle": "Subtitle", "theme": "emerald", "stats": [{ "value": "...", "label": "..." }],` : ""}
  "sections": [
    { "heading": "Section heading", "body": "Rich, clear paragraph", "bullets": ["Detailed point 1", "Detailed point 2", "Detailed point 3"], "callout": "Helpful insight" }
  ]${i === reportChunks.length - 1 ? `, "conclusion": "Warm wrap-up and next steps", "followUps": ["Explain simpler", "Turn into slides", "Quiz me on this"]` : ""}
}
${langRule}
${antiShrinkRule}`;

        try {
          const { parsed, modelUsed: usedModel } = await invokeGroqChunk({
            systemPrompt: sys,
            userPrompt: `User request: "${prompt}"\n${subjectLockRule ? `${subjectLockRule}\n` : ""}Generate ONLY: ${reportChunks[i]}`,
            maxTokens: 2200,
          });
          modelUsed = usedModel;
          if (i === 0) {
            if (parsed.title) docData.title = ensureSubjectInTitle(parsed.title, subjects, classBoardLabel);
            if (parsed.subtitle) docData.subtitle = String(parsed.subtitle).slice(0, 120);
            if (parsed.theme) docData.theme = parsed.theme;
            if (Array.isArray(parsed.stats)) docData.stats = parsed.stats.slice(0, 4);
          }
          if (Array.isArray(parsed.sections)) {
            docData.sections.push(...parsed.sections);
          }
          if (parsed.conclusion) docData.conclusion = String(parsed.conclusion);
          if (Array.isArray(parsed.followUps)) docData.followUps = parsed.followUps;
        } catch (chunkErr) {
          console.warn(`[pdf] report chunk ${i + 1} skipped:`, chunkErr?.message || chunkErr);
          if (i === 0) throw chunkErr;
          break;
        }
      }
    } else {
      const sys =
        docType === "question_bank"
          ? `You are Nebula AI's expert teacher.
${subjectLockRule ? `${subjectLockRule}\n` : ""}Return ONLY valid JSON:
{
  "title": "Clear title including subject name",
  "subtitle": "Subtitle",
  "sections": [
    {
      "heading": "Part title",
      "questions": [
        { "number": "1", "question": "Question text", "marks": "2 Marks", "options": [], "answer": "Short key/hint" }
      ]
    }
  ],
  "conclusion": "Friendly exam tips",
  "followUps": ["Add more 5-mark questions", "Tanglish-la explain pannu", "Quiz me!"]
}
${langRule}
${antiShrinkRule}
Generate real exam questions — NO KPI cards or executive summaries.`
          : `You are Nebula AI's document designer.
${subjectLockRule ? `${subjectLockRule}\n` : ""}Return ONLY valid JSON:
{
  "title": "Clear title",
  "subtitle": "Subtitle",
  "category": "STUDY BRIEF",
  "theme": "emerald",
  "stats": [{ "value": "...", "label": "..." }],
  "sections": [{ "heading": "Heading", "body": "Clear paragraph", "bullets": ["Point 1", "Point 2", "Point 3"], "callout": "Helpful note" }],
  "conclusion": "Warm key takeaways",
  "followUps": ["Explain simpler", "Turn into a PPT", "Quiz me on this"]
}
${langRule}
${antiShrinkRule}`;

      const { parsed, modelUsed: usedModel } = await invokeGroqChunk({
        systemPrompt: sys,
        userPrompt: subjectLockRule ? `${prompt}\n\n${subjectLockRule}` : prompt,
        maxTokens: 2800,
      });
      modelUsed = usedModel;
      docData = {
        ...docData,
        ...parsed,
        title: ensureSubjectInTitle(parsed.title || docData.title, subjects, classBoardLabel),
        docType,
      };
    }
  } catch (err) {
    console.error("[pdf] generation error:", err?.message || err);
    const rateLimited = isRateLimitError(err);
    const timedOut = String(err?.message || "").toLowerCase().includes("timed out");
    const detailLine = rateLimited
      ? "The AI hit a brief speed limit — wait **5–10 seconds** and tap the **Retry** button below."
      : timedOut
      ? "That PDF took a little too long to draft — tap **Retry** below or try a shorter 2–3 page version."
      : "The draft response came back incomplete — tap the **Retry** button below and I'll rebuild it cleanly.";
    const shortSubject = lockedSubject || "study";
    return {
      aiResponse: `### Oops, couldn't put that PDF together just yet\n\n${detailLine} **No credits were used.**`,
      fileDownload: null,
      followUps: [
        `Create a 2-page ${shortSubject} question bank PDF`,
        `Write important ${shortSubject} questions in chat`,
      ],
      modelUsed: rateLimited ? "pdf-rate-limit" : "pdf-groq-error",
      isStub: true,
    };
  }

  if (lockedSubject) {
    docData.title = ensureSubjectInTitle(docData.title, subjects, classBoardLabel);
  }

  let pdfBuffer;
  let totalPages = 1;
  try {
    const built = await buildPdfWithMeta(docData);
    pdfBuffer = built.buffer;
    totalPages = built.pageCount;
  } catch (err) {
    console.error("[pdf] buffer error:", err?.message || err);
    return {
      aiResponse:
        "### Couldn't render the PDF pages\n\nNo worries — **no credits were used**. Tap Retry and I'll give it another shot!",
      fileDownload: null,
      followUps: ["Retry generating this PDF"],
      modelUsed: "pdf-build-error",
      isStub: true,
    };
  }

  const fileName = slugifyFileName(docData.title || prompt, "pdf");
  const publicId = fileName.replace(/\.pdf$/i, "");
  const resourceType = "auto";
  let downloadUrl = "";
  let fileBytes = pdfBuffer.length;

  if (isCloudinaryConfigured()) {
    console.log(
      `[pdf] upload start (resource_type=${resourceType}, bytes=${pdfBuffer.length})`
    );
    try {
      const uploaded = await uploadBufferToCloudinary(
        pdfBuffer,
        "nebula-ai/pdfs",
        publicId,
        resourceType,
        UPLOAD_TIMEOUT_MS
      );
      downloadUrl = uploaded.url;
      fileBytes = uploaded.bytes;
    } catch (err) {
      const code = err?.http_code || err?.status || err?.statusCode || "ERR";
      console.warn(
        `[pdf] Cloudinary upload fallback (http_code=${code}, resource_type=${resourceType}, bytes=${pdfBuffer.length}):`,
        err?.message || err
      );
    }
  }

  if (!downloadUrl) {
    if (pdfBuffer.length <= MAX_DATA_URL_BYTES) {
      downloadUrl = `data:${PDF_MIME};base64,${pdfBuffer.toString("base64")}`;
    } else {
      return {
        aiResponse:
          "### That PDF came out a bit too big to share inline\n\nTry asking for slightly fewer pages and I'll pack it neatly — **no credits were used**.",
        fileDownload: null,
        followUps: ["Make a 5-page version instead"],
        modelUsed: "pdf-upload-error",
        isStub: true,
      };
    }
  }

  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const sectionTitles = Array.isArray(docData.sections)
    ? docData.sections.map((s) => String(s.heading || "")).filter(Boolean).slice(0, 8)
    : [];
  const sizeKb = Math.max(1, Math.round(fileBytes / 1024));

  const fileDownload = {
    fileType: "pdf",
    fileName,
    url: downloadUrl,
    bytes: fileBytes,
    expiresAt,
    preview: {
      title: docData.title || "Nebula AI Document",
      subtitle: docData.subtitle || "",
      theme: docData.theme || "emerald",
      category: docData.category || (docType === "question_bank" ? "EXAM BANK" : "PDF"),
      pageCount: totalPages,
      sectionCount: sectionTitles.length,
      sections: sectionTitles,
    },
  };

  const tamilNote =
    (isTamilSubject || hasTamilScript) && !fontReady
      ? "\n\n*Tip: Add `NotoSansTamil-Regular.ttf` in `server/assets/fonts/` to display native Tamil script inside PDFs — for now, I wrote it cleanly in English/transliteration so nothing looks broken.*"
      : "";

  const summary = `### Your PDF is ready: ${docData.title || "Document"}\n\nReady: **${totalPages} ${totalPages === 1 ? "page" : "pages"}**, **${sectionTitles.length} sections**, **${sizeKb} KB**. Your file is ready right now — tap **Save** below to keep it!${tamilNote}`;

  return {
    aiResponse: summary,
    fileDownload,
    followUps:
      Array.isArray(docData.followUps) && docData.followUps.length > 0
        ? docData.followUps.slice(0, 4)
        : ["Explain simpler", "Tanglish-la sollu", "Quiz me on this"],
    modelUsed,
    isStub: false,
  };
}
