import { TavilySearch } from "@langchain/tavily";

export function isTavilyConfigured() {
  return Boolean(process.env.TAVILY_API_KEY && process.env.TAVILY_API_KEY.trim());
}

export function getTavilySearch(options = {}) {
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error("Missing TAVILY_API_KEY in server .env configuration.");
    err.statusCode = 503;
    throw err;
  }

  return new TavilySearch({
    tavilyApiKey: apiKey,
    maxResults: options.maxResults ?? 5,
    includeImages: true,
    topic: "general",
  });
}
