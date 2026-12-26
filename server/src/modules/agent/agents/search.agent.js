import { getTavilySearch, isTavilyConfigured } from "../../../config/tavily.js";

function normalizeSearchPayload(raw) {
  if (!raw) return { results: [], images: [] };

  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {
        results: [{ title: "Search Results", url: "", content: raw }],
        images: [],
      };
    }
  }

  if (Array.isArray(parsed)) {
    return { results: parsed, images: [] };
  }

  const results = Array.isArray(parsed.results) ? parsed.results : [];
  const rawImages = Array.isArray(parsed.images) ? parsed.images : [];
  const images = rawImages
    .map((img) => (typeof img === "string" ? img : img?.url || ""))
    .filter((url) => typeof url === "string" && /^https?:\/\//i.test(url))
    .slice(0, 4);

  return { results, images };
}

export async function searchAgentNode(state) {
  if (!isTavilyConfigured()) {
    return {
      aiResponse:
        "### Web Search Unavailable\n\nMissing `TAVILY_API_KEY` in `server/.env`. Add your free Tavily API key and restart the server — **no credits were deducted**.",
      sources: [],
      images: [],
      searchResults: "",
      followUps: ["Answer this with the Chat agent instead"],
      modelUsed: "tavily-missing-key",
      isStub: true,
    };
  }

  try {
    const tavily = getTavilySearch({ maxResults: 5 });
    const raw = await tavily.invoke({ query: state.prompt });
    const { results, images } = normalizeSearchPayload(raw);

    const sources = results
      .filter((item) => item && item.url && /^https?:\/\//i.test(item.url))
      .slice(0, 5)
      .map((item) => ({
        title: String(item.title || item.url).trim().slice(0, 120),
        url: item.url,
      }));

    const searchResults = results
      .slice(0, 5)
      .map((item, idx) => {
        const title = item.title || "Untitled Source";
        const url = item.url || "";
        const snippet = String(item.content || item.snippet || "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 500);
        return `[${idx + 1}] ${title}\nURL: ${url}\nExcerpt: ${snippet}`;
      })
      .join("\n\n");

    return {
      searchResults,
      sources,
      images,
      isStub: false,
    };
  } catch (err) {
    console.error("[search] Tavily error:", err.message);
    return {
      aiResponse:
        "### Web Search Error\n\nTavily could not complete this search right now. Check `TAVILY_API_KEY` or retry shortly — **no credits were deducted**.",
      sources: [],
      images: [],
      searchResults: "",
      followUps: ["Retry this search", "Answer with general knowledge via Chat"],
      modelUsed: "tavily-error",
      isStub: true,
    };
  }
}
