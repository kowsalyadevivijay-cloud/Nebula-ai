import { SystemMessage, HumanMessage } from "@langchain/core/messages";
import {
  getGeminiLLM,
  getGeminiModelName,
  getGroqLLM,
  getGroqModelName,
  isGeminiConfigured,
  isGeminiFallbackError,
} from "../../../config/llmModels.js";

const BUILD_INTENT_PATTERN =
  /\b(build|create|make|generate|design|code)\b.*\b(app|ui|website|webpage|page|dashboard|widget|game|calculator|timer|tracker|card|form|component|html|landing|portfolio|adventure|tool|clock|todo|kanban|preview)\b|\b(index\.html|html\s*(,|and|\/)\s*css|interactive\s+\w+)/i;

const APP_SYSTEM_PROMPT = `You are Nebula AI's expert frontend engineer.
Return ONLY valid JSON (no markdown fences, no commentary outside JSON) with this exact shape:
{
  "title": "Short app title (max 36 chars)",
  "summary": "Brief Markdown summary of what you built and key features",
  "files": [
    { "name": "index.html", "language": "html", "content": "complete HTML document without external broken assets" },
    { "name": "style.css", "language": "css", "content": "modern responsive CSS with dark emerald/slate aesthetics when unspecified" },
    { "name": "script.js", "language": "javascript", "content": "clean interactive vanilla JS" }
  ],
  "followUps": ["Short idea 1", "Short idea 2", "Short idea 3"]
}
Ensure the app runs standalone inside a sandboxed iframe with zero build step.`;

const EXPLAIN_SYSTEM_PROMPT = `You are Nebula AI's senior software engineer.
Help the user explain, debug, refactor, or answer coding questions using clean Markdown with concise headings, bullet lists, and fenced code blocks with explicit language tags.
At the end, append:
<<<FOLLOW_UPS>>>
["Follow-up 1", "Follow-up 2", "Follow-up 3"]`;

function extractJsonObject(text) {
  const cleaned = String(text || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("Could not parse structured coding JSON.");
  }
}

function parseExplainResponse(text) {
  const marker = "<<<FOLLOW_UPS>>>";
  const raw = String(text || "");
  const idx = raw.indexOf(marker);
  if (idx === -1) return { reply: raw.trim(), followUps: [] };

  const reply = raw.slice(0, idx).trim();
  const tail = raw.slice(idx + marker.length).trim();
  let followUps = [];
  try {
    const match = tail.match(/\[[\s\S]*\]/);
    if (match) {
      const arr = JSON.parse(match[0]);
      if (Array.isArray(arr)) {
        followUps = arr
          .filter((item) => typeof item === "string" && item.trim())
          .map((item) => item.trim().slice(0, 70))
          .slice(0, 3);
      }
    }
  } catch {
    followUps = [];
  }
  return { reply, followUps };
}

async function invokeWithFallback(messages) {
  let fallbackReason = "";

  if (isGeminiConfigured()) {
    const geminiModel = getGeminiModelName();
    try {
      const gemini = getGeminiLLM({ model: geminiModel, temperature: 0.3 });
      const res = await gemini.invoke(messages);
      return {
        text: typeof res?.content === "string" ? res.content : String(res?.content || ""),
        modelUsed: geminiModel,
        fallbackNote: "",
      };
    } catch (err) {
      if (!isGeminiFallbackError(err)) {
        throw err;
      }
      fallbackReason = err.status === 429 ? "Gemini rate-limited" : `Gemini unavailable (${err.status || "fallback"})`;
      console.warn(`[coding] Falling back to Groq: ${err.message}`);
    }
  } else {
    fallbackReason = "GEMINI_API_KEY not set";
  }

  const groqModel = getGroqModelName();
  const groq = getGroqLLM({ model: groqModel, temperature: 0.3, maxTokens: 4096 });
  const res = await groq.invoke(messages);
  return {
    text: typeof res?.content === "string" ? res.content : String(res?.content || ""),
    modelUsed: `${groqModel} (fallback)`,
    fallbackNote: `Answered by **${groqModel}** (${fallbackReason}).`,
  };
}

export async function codingAgentNode(state) {
  const isBuildRequest = BUILD_INTENT_PATTERN.test(state.prompt);

  if (isBuildRequest) {
    const { text, modelUsed, fallbackNote } = await invokeWithFallback([
      new SystemMessage(APP_SYSTEM_PROMPT),
      new HumanMessage(state.prompt),
    ]);

    try {
      const parsed = extractJsonObject(text);
      const files = Array.isArray(parsed.files)
        ? parsed.files
            .filter((f) => f && f.name && typeof f.content === "string")
            .map((f) => ({
              name: String(f.name).trim(),
              language: String(f.language || "text").trim(),
              content: f.content,
            }))
        : [];

      if (files.length > 0) {
        const title = String(parsed.title || "Generated App").trim().slice(0, 48);
        const modelBadge = fallbackNote || `Answered by **${modelUsed}**.`;
        const summary = `${String(parsed.summary || `Built **${title}** — ready to preview in the Artifact Workbench.`).trim()}\n\n> ${modelBadge}`;
        const followUps = Array.isArray(parsed.followUps)
          ? parsed.followUps
              .filter((x) => typeof x === "string" && x.trim())
              .map((x) => x.trim().slice(0, 70))
              .slice(0, 3)
          : ["Add a dark/light toggle", "Improve mobile responsiveness", "Add animations and polish"];

        return {
          aiResponse: summary,
          artifact: {
            id: `art-${Date.now()}`,
            type: "code",
            title,
            files,
          },
          followUps,
          modelUsed,
          isStub: false,
        };
      }
    } catch (err) {
      console.warn("[coding] Structured JSON parse failed, returning markdown:", err.message);
    }

    const modelBadge = fallbackNote || `Answered by **${modelUsed}**.`;
    return {
      aiResponse: `${text.trim()}\n\n> ${modelBadge}`,
      artifact: null,
      followUps: ["Package this into index.html, style.css, and script.js"],
      modelUsed,
      isStub: false,
    };
  }

  const { text, modelUsed, fallbackNote } = await invokeWithFallback([
    new SystemMessage(EXPLAIN_SYSTEM_PROMPT),
    new HumanMessage(state.prompt),
  ]);

  const { reply, followUps } = parseExplainResponse(text);
  const modelBadge = fallbackNote || `Answered by **${modelUsed}**.`;

  return {
    aiResponse: `${reply}\n\n> ${modelBadge}`,
    artifact: null,
    followUps,
    modelUsed,
    isStub: false,
  };
}
