import { SystemMessage, HumanMessage } from "@langchain/core/messages";
import User from "../../auth/user.model.js";
import {
  FALLBACK_GROQ_MODEL,
  getGeminiLLM,
  getGeminiModelName,
  getGroqLLM,
  getGroqModelName,
  isGeminiConfigured,
  isGroqConfigured,
  isJsonFormatError,
  isRateLimitError,
  isReasoningParamError,
  RATE_LIMIT_PAYLOAD,
} from "../../../config/llmModels.js";
import { extractJsonObject } from "../utils/fileBuilders.js";

const MINDMAP_COST = 1;
const MAX_INPUT_CHARS = 3500;
const VALID_COLORS = ["emerald", "cyan", "violet", "amber", "magenta"];

const MINDMAP_SYSTEM_PROMPT = `Return raw JSON only. No markdown fences, no commentary, no <think> text.
Schema:
{
  "root": { "id": "root", "label": "Short title (max 26 chars)", "summary": "Under 14 words" },
  "branches": [
    {
      "id": "b1",
      "label": "Branch label (max 22 chars)",
      "colorKey": "cyan",
      "summary": "Under 14 words",
      "children": [
        { "id": "b1-c1", "label": "Subtopic (max 22 chars)", "summary": "Under 14 words" }
      ]
    }
  ]
}
Include 4 to 5 branches with 2 to 3 children each. Cycle colorKey from: "emerald", "cyan", "violet", "amber", "magenta".`;

const COMPACT_SYSTEM_PROMPT = `Return raw JSON only (no fences, no prose).
Schema:
{"root":{"id":"root","label":"Title","summary":"<=10 words"},"branches":[{"id":"b1","label":"Label","colorKey":"cyan","summary":"<=10 words","children":[{"id":"b1-c1","label":"Sub","summary":"<=10 words"}]}]}
Generate exactly 4 branches with 2 children each.`;

function getFinishReason(res) {
  return (
    res?.response_metadata?.finish_reason ||
    res?.response_metadata?.stop_reason ||
    res?.additional_kwargs?.finish_reason ||
    "unknown"
  );
}

async function invokeGroqMindMap({ model, messages, maxTokens }) {
  const attempts = [
    { skipReasoningParams: false, responseFormat: { type: "json_object" } },
    { skipReasoningParams: false, responseFormat: null },
    { skipReasoningParams: true, responseFormat: null },
  ];

  let lastErr = null;
  for (const opts of attempts) {
    try {
      const llm = getGroqLLM({
        model,
        temperature: 0.25,
        maxTokens,
        timeout: 22000,
        reasoningEffort: "low",
        skipReasoningParams: opts.skipReasoningParams,
        responseFormat: opts.responseFormat,
      });
      const res = await llm.invoke(messages);
      return { res, model };
    } catch (err) {
      lastErr = err;
      if (isJsonFormatError(err) || isReasoningParamError(err)) {
        continue;
      }
      throw err;
    }
  }
  throw lastErr || new Error("Groq mind map request failed.");
}

async function invokeGeminiMindMap(messages) {
  const model = getGeminiModelName();
  const llm = getGeminiLLM({
    model,
    temperature: 0.25,
    maxOutputTokens: 2048,
  });
  const res = await llm.invoke(messages);
  return { res, model };
}

function sanitizeMindMap(raw, fallbackTitle) {
  const rootLabel = String(raw?.root?.label || fallbackTitle || "Topic").slice(0, 36);
  const rootSummary = String(raw?.root?.summary || "Generated conceptual map.").slice(0, 180);
  const rawBranches = Array.isArray(raw?.branches) ? raw.branches : [];

  const branches = rawBranches.slice(0, 6).map((b, bi) => {
    const colorKey = VALID_COLORS.includes(b?.colorKey)
      ? b.colorKey
      : VALID_COLORS[bi % VALID_COLORS.length];
    const children = (Array.isArray(b?.children) ? b.children : [])
      .slice(0, 3)
      .map((c, ci) => ({
        id: String(c?.id || `b${bi + 1}-c${ci + 1}`),
        label: String(c?.label || `Detail ${ci + 1}`).slice(0, 28),
        summary: String(c?.summary || "").slice(0, 160),
      }));

    return {
      id: String(b?.id || `b${bi + 1}`),
      label: String(b?.label || `Branch ${bi + 1}`).slice(0, 28),
      colorKey,
      summary: String(b?.summary || "").slice(0, 160),
      children,
    };
  });

  if (branches.length === 0) {
    throw new Error("Mind map contained no branches.");
  }

  return {
    root: { id: "root", label: rootLabel, summary: rootSummary },
    branches,
  };
}

export async function generateMindMap(req, res) {
  try {
    if (!isGroqConfigured()) {
      return res.status(503).json({
        success: false,
        message: "Missing GROQ_API_KEY in server .env configuration.",
      });
    }

    const { text, title = "" } = req.body || {};
    const cleanText = String(text || "").trim().slice(0, MAX_INPUT_CHARS);
    if (!cleanText) {
      return res.status(400).json({
        success: false,
        message: "Source text is required to generate a mind map.",
      });
    }

    const currentUser = await User.findById(req.user._id).lean();
    if (!currentUser || currentUser.credits < MINDMAP_COST) {
      return res.status(402).json({
        success: false,
        message: `Insufficient credits (${currentUser?.credits ?? 0} remaining, ${MINDMAP_COST} required).`,
      });
    }

    const model = FALLBACK_GROQ_MODEL || getGroqModelName();
    const primaryMessages = [
      new SystemMessage(MINDMAP_SYSTEM_PROMPT),
      new HumanMessage(`Title hint: ${String(title).slice(0, 60)}\n\nSource:\n${cleanText}`),
    ];

    let tree = null;
    let lastErr = null;
    let modelUsed = model;

    try {
      const { res: llmRes, model: used } = await invokeGroqMindMap({
        model,
        messages: primaryMessages,
        maxTokens: 2000,
      });
      modelUsed = used;
      const parsed = extractJsonObject(llmRes?.content, {
        model: used,
        finishReason: getFinishReason(llmRes),
      });
      tree = sanitizeMindMap(parsed, title || cleanText.slice(0, 28));
    } catch (err) {
      if (isRateLimitError(err)) throw err;
      lastErr = err;
      console.warn("[mindmap] primary attempt failed, retrying compact:", err?.message || err);
    }

    if (!tree) {
      const compactMessages = [
        new SystemMessage(COMPACT_SYSTEM_PROMPT),
        new HumanMessage(`Title: ${String(title).slice(0, 48)}\n\nSource:\n${cleanText.slice(0, 2200)}`),
      ];

      if (isGeminiConfigured()) {
        try {
          const { res: gRes, model: gModel } = await invokeGeminiMindMap(compactMessages);
          modelUsed = gModel;
          const parsed = extractJsonObject(gRes?.content, {
            model: gModel,
            finishReason: getFinishReason(gRes),
          });
          tree = sanitizeMindMap(parsed, title || cleanText.slice(0, 28));
        } catch (gErr) {
          lastErr = gErr;
          console.warn("[mindmap] gemini fallback failed:", gErr?.message || gErr);
        }
      }

      if (!tree) {
        const retryModel = getGroqModelName() || model;
        const { res: retryRes, model: rModel } = await invokeGroqMindMap({
          model: retryModel,
          messages: compactMessages,
          maxTokens: 2000,
        });
        modelUsed = rModel;
        const parsed = extractJsonObject(retryRes?.content, {
          model: rModel,
          finishReason: getFinishReason(retryRes),
        });
        tree = sanitizeMindMap(parsed, title || cleanText.slice(0, 28));
      }
    }

    if (!tree) {
      throw lastErr || new Error("Could not parse structured JSON output.");
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $inc: { credits: -MINDMAP_COST } },
      { new: true }
    )
      .select("credits")
      .lean();

    return res.status(200).json({
      success: true,
      mindMap: tree,
      modelUsed,
      creditsUsed: MINDMAP_COST,
      credits: Math.max(0, updatedUser?.credits ?? currentUser.credits - MINDMAP_COST),
    });
  } catch (err) {
    if (isRateLimitError(err)) {
      return res.status(429).json({ success: false, ...RATE_LIMIT_PAYLOAD });
    }
    console.error("[mindmap] error:", err?.message || err);
    return res.status(502).json({
      success: false,
      message: err?.message || "Could not generate mind map. No credits deducted.",
    });
  }
}
