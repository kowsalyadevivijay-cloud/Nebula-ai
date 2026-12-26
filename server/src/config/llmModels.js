import { ChatGroq } from "@langchain/groq";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
export const FALLBACK_GROQ_MODEL = "openai/gpt-oss-20b";
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export const RATE_LIMIT_PAYLOAD = {
  retryable: true,
  error:
    "Rate limit hit — please wait a few seconds and retry (optional fallback: openai/gpt-oss-20b).",
};

const groqCache = new Map();
const geminiCache = new Map();

export function isGroqConfigured() {
  return Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim());
}

export function getGroqModelName() {
  return process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
}

export function resolveChatModel(tone) {
  if (String(tone || "").toLowerCase() === "concise") {
    return FALLBACK_GROQ_MODEL;
  }
  return getGroqModelName();
}

export function getGroqLLM(options = {}) {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error("Missing GROQ_API_KEY in server .env configuration.");
    err.statusCode = 503;
    throw err;
  }

  const model = options.model || getGroqModelName();
  const temperature = options.temperature ?? 0.5;
  const maxTokens = options.maxTokens ?? 2048;
  const timeout = options.timeout ?? 15000;
  const skipReasoningParams = Boolean(options.skipReasoningParams);
  const reasoningEffort = options.reasoningEffort || "low";
  const responseFormat = options.responseFormat || null;
  const rfKey = responseFormat?.type || "none";
  const cacheKey = `${model}:${temperature}:${maxTokens}:${timeout}:${skipReasoningParams ? "plain" : reasoningEffort}:${rfKey}`;

  if (groqCache.has(cacheKey)) {
    return groqCache.get(cacheKey);
  }

  const baseConfig = {
    apiKey,
    model,
    temperature,
    maxTokens,
    maxRetries: 0,
    timeout,
  };

  let client;
  const modelKwargs = {};
  if (!skipReasoningParams) {
    modelKwargs.reasoning_effort = reasoningEffort;
    modelKwargs.reasoning_format = "hidden";
  }
  if (responseFormat) {
    modelKwargs.response_format = responseFormat;
  }

  if (Object.keys(modelKwargs).length === 0) {
    client = new ChatGroq(baseConfig);
  } else {
    try {
      client = new ChatGroq({
        ...baseConfig,
        modelKwargs,
      });
    } catch {
      client = new ChatGroq(baseConfig);
    }
  }

  groqCache.set(cacheKey, client);
  return client;
}

export function isReasoningParamError(err) {
  if (!err) return false;
  const status = err.status || err.statusCode || err.response?.status;
  const msg = String(err.message || "").toLowerCase();
  return (
    status === 400 &&
    (msg.includes("reasoning") ||
      msg.includes("response_format") ||
      msg.includes("json_object") ||
      msg.includes("unsupported") ||
      msg.includes("property"))
  );
}

export function isJsonFormatError(err) {
  if (!err) return false;
  const status = err.status || err.statusCode || err.response?.status;
  const msg = String(err.message || "").toLowerCase();
  return (
    status === 400 &&
    (msg.includes("response_format") ||
      msg.includes("json_object") ||
      msg.includes("json_validate_failed"))
  );
}

export function isRateLimitError(err) {
  if (!err) return false;
  const status = err.status || err.statusCode || err.response?.status;
  if (status === 429) return true;
  const msg = String(err.message || "").toLowerCase();
  return msg.includes("429") || msg.includes("rate limit") || msg.includes("too many requests");
}

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

export function getGeminiModelName() {
  const configured = process.env.GEMINI_MODEL?.trim();
  if (!configured || configured === "gemini-2.5-flash") {
    return DEFAULT_GEMINI_MODEL;
  }
  return configured;
}

export function getGeminiLLM(options = {}) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error("Missing GEMINI_API_KEY in server .env configuration.");
    err.statusCode = 503;
    throw err;
  }

  const model = options.model || getGeminiModelName();
  const temperature = options.temperature ?? 0.3;
  const maxOutputTokens = options.maxOutputTokens ?? 4096;
  const cacheKey = `${model}:${temperature}:${maxOutputTokens}`;

  if (geminiCache.has(cacheKey)) {
    return geminiCache.get(cacheKey);
  }

  let client;
  try {
    client = new ChatGoogleGenerativeAI({
      apiKey,
      model,
      temperature,
      maxOutputTokens,
      thinkingConfig: { thinkingLevel: "MINIMAL" },
    });
  } catch {
    client = new ChatGoogleGenerativeAI({
      apiKey,
      model,
      temperature,
      maxOutputTokens,
    });
  }

  geminiCache.set(cacheKey, client);
  return client;
}

export function isGeminiFallbackError(err) {
  if (!err) return false;
  const status = err.status || err.statusCode || err.response?.status;
  if (status === 404 || status === 429 || status === 503) return true;
  const msg = String(err.message || "").toLowerCase();
  return (
    msg.includes("404") ||
    msg.includes("not found") ||
    msg.includes("429") ||
    msg.includes("quota") ||
    msg.includes("rate limit") ||
    msg.includes("missing gemini_api_key") ||
    msg.includes("api key")
  );
}
