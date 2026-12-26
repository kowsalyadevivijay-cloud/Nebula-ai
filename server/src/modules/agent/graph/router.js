import { SystemMessage, HumanMessage } from "@langchain/core/messages";
import {
  FALLBACK_GROQ_MODEL,
  getGroqLLM,
  getGroqModelName,
  isReasoningParamError,
} from "../../../config/llmModels.js";

const VALID_AGENTS = ["chat", "search", "coding", "pdf", "ppt", "vision", "rag"];

const GREETING_PATTERN =
  /^(hi|hey|hello|yo|sup|hiya|good\s+(morning|afternoon|evening)|thanks|thank\s+you|ok|okay|cool|great|bye|goodbye)[!.?,\s]*$/i;

const INTENT_RULES = [
  { agent: "pdf", pattern: /\b(generate|create|make|export|build|draft)\b.*\bpdf\b|\bas a pdf\b/i },
  { agent: "ppt", pattern: /\b(generate|create|make|build|design)\b.*\b(ppt|pptx|powerpoint|slide\s*deck|slides|presentation)\b/i },
  { agent: "vision", pattern: /\b(generate|create|draw|render|paint|make)\b.*\b(image|picture|photo|illustration|artwork|logo|wallpaper|poster)\b/i },
  { agent: "rag", pattern: /\b(uploaded|attached|my)\s+(pdf|doc|document|file|notes|txt)\b|\bfrom\s+the\s+document\b/i },
  { agent: "search", pattern: /\b(latest|today|yesterday|current|recent|news|price|weather|score|release\s+date|search\s+(the\s+)?web|look\s+up|this\s+week|this\s+month)\b/i },
  { agent: "coding", pattern: /\b(build|create|code|write|debug|fix|refactor)\b.*\b(app|website|webpage|dashboard|widget|html|css|javascript|react|python|sql|function|bug|error|component|game|calculator)\b|```/i },
];

const ROUTER_SYSTEM_PROMPT = `You are Nebula AI's strict intent router.
Classify the user's prompt into EXACTLY ONE lowercase word from this list:
- chat
- search
- coding
- pdf
- ppt
- vision
- rag

Respond with ONLY that single word and nothing else.`;

export function classifyDeterministic(prompt) {
  const text = String(prompt || "").trim();
  if (!text) return "chat";
  if (GREETING_PATTERN.test(text) || text.split(/\s+/).length <= 3 && !/\b(pdf|ppt|image|news|search|code|bug|html)\b/i.test(text)) {
    return "chat";
  }
  for (const rule of INTENT_RULES) {
    if (rule.pattern.test(text)) {
      return rule.agent;
    }
  }
  return null;
}

export async function resolveAgentFast(prompt, selectedAgent = "auto") {
  const requested = String(selectedAgent || "auto").toLowerCase();
  if (requested !== "auto" && VALID_AGENTS.includes(requested)) {
    return requested;
  }

  const fastMatch = classifyDeterministic(prompt);
  if (fastMatch) {
    return fastMatch;
  }

  const routerModel = FALLBACK_GROQ_MODEL || getGroqModelName();
  const promptMessages = [
    new SystemMessage(ROUTER_SYSTEM_PROMPT),
    new HumanMessage(prompt),
  ];
  let response;
  try {
    const llm = getGroqLLM({
      model: routerModel,
      temperature: 0,
      maxTokens: 16,
      reasoningEffort: "low",
    });
    response = await llm.invoke(promptMessages);
  } catch (err) {
    if (!isReasoningParamError(err)) throw err;
    const plain = getGroqLLM({
      model: routerModel,
      temperature: 0,
      maxTokens: 16,
      skipReasoningParams: true,
    });
    response = await plain.invoke(promptMessages);
  }

  const rawText = String(response?.content || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, "");

  return VALID_AGENTS.includes(rawText) ? rawText : "chat";
}

export async function routerNode(state) {
  const requested = String(state.agent || state.selectedAgent || "auto").toLowerCase();
  const chosen = await resolveAgentFast(state.prompt, requested);

  return {
    agent: chosen,
    selectedAgent: requested === "auto" ? "auto" : chosen,
  };
}
