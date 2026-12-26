import mongoose from "mongoose";
import { SystemMessage, HumanMessage } from "@langchain/core/messages";
import DocumentChunk from "../../rag/documentChunk.model.js";
import { getGroqLLM, resolveChatModel } from "../../../config/llmModels.js";
import { FOLLOWUP_DELIMITER, parseReplyAndFollowUps } from "./chat.agent.js";

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "what", "about", "into",
  "your", "have", "does", "are", "was", "were", "can", "will", "how", "why",
  "who", "where", "when", "which", "please", "tell", "give", "show", "find",
]);

function extractKeywords(prompt) {
  return Array.from(
    new Set(
      String(prompt || "")
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
    )
  ).slice(0, 12);
}

function scoreChunk(text, keywords, fullQuery) {
  const lower = String(text || "").toLowerCase();
  let score = 0;
  for (const kw of keywords) {
    const matches = lower.split(kw).length - 1;
    if (matches > 0) {
      score += 2 + Math.min(matches, 4);
    }
  }
  const cleanPhrase = String(fullQuery || "").toLowerCase().trim().slice(0, 60);
  if (cleanPhrase.length > 6 && lower.includes(cleanPhrase)) {
    score += 5;
  }
  return score;
}

async function tryQueryEmbedding(query) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const model = process.env.GEMINI_EMBEDDING_MODEL?.trim() || "text-embedding-004";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${apiKey}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: `models/${model}`,
        content: { parts: [{ text: query }] },
      }),
    });
    clearTimeout(timeout);
    if (!resp.ok) return null;
    const json = await resp.json();
    const values = json?.embedding?.values;
    return Array.isArray(values) && values.length > 0 ? values : null;
  } catch {
    return null;
  }
}

export async function retrieveRagPassages({ userId, prompt, activeDocs = [] }) {
  const objectUserId =
    typeof userId === "string" ? new mongoose.Types.ObjectId(userId) : userId;

  const filter = { userId: objectUserId };
  if (Array.isArray(activeDocs) && activeDocs.length > 0) {
    filter.fileName = { $in: activeDocs.map(String) };
  }

  const totalChunks = await DocumentChunk.countDocuments(filter);
  if (totalChunks === 0) {
    return { empty: true, chunks: [], ragSources: [], contextText: "" };
  }

  let ranked = [];

  const hasEmbeddings = await DocumentChunk.exists({
    ...filter,
    "embedding.0": { $exists: true },
  });

  if (hasEmbeddings) {
    const queryVector = await tryQueryEmbedding(prompt);
    if (queryVector) {
      try {
        const vectorHits = await DocumentChunk.aggregate([
          {
            $vectorSearch: {
              index: "vector_index",
              path: "embedding",
              queryVector,
              numCandidates: 40,
              limit: 5,
              filter: { userId: objectUserId },
            },
          },
          {
            $project: {
              fileName: 1,
              chunkIndex: 1,
              pageHint: 1,
              text: 1,
              score: { $meta: "vectorSearchScore" },
            },
          },
        ]);
        if (Array.isArray(vectorHits) && vectorHits.length > 0) {
          ranked =
            Array.isArray(activeDocs) && activeDocs.length > 0
              ? vectorHits.filter((h) => activeDocs.includes(h.fileName))
              : vectorHits;
        }
      } catch {
        ranked = [];
      }
    }
  }

  if (ranked.length === 0) {
    const candidates = await DocumentChunk.find(filter)
      .select("fileName chunkIndex pageHint text")
      .limit(120)
      .lean();
    const keywords = extractKeywords(prompt);

    ranked = candidates
      .map((chunk) => ({
        ...chunk,
        score: scoreChunk(chunk.text, keywords, prompt),
      }))
      .sort((a, b) => b.score - a.score || a.chunkIndex - b.chunkIndex)
      .slice(0, 5);
  }

  const ragSources = ranked.map((c) => ({
    fileName: c.fileName,
    chunkIndex: c.chunkIndex,
    pageHint: c.pageHint || null,
    snippet: String(c.text || "").slice(0, 260),
    score: typeof c.score === "number" ? Math.round(c.score * 100) / 100 : 1,
  }));

  const contextText = ranked
    .map(
      (c) =>
        `[${c.fileName} • #${c.chunkIndex}${c.pageHint ? ` • p.${c.pageHint}` : ""}]\n${c.text}`
    )
    .join("\n\n---\n\n");

  return { empty: false, chunks: ranked, ragSources, contextText };
}

export function buildRagSystemPrompt(contextText, tone = "concise") {
  return `You are Nebula AI's Docs Nexus assistant.
Answer strictly using the document excerpts provided below. Cite relevant passages inline using the format [filename • #chunk]. If the excerpts do not contain the answer, say so honestly instead of guessing.
Tone preference: ${tone}.

Document Excerpts:
${contextText}

At the end of your response, append:
${FOLLOWUP_DELIMITER}
["Follow-up 1", "Follow-up 2", "Follow-up 3"]`;
}

export async function ragAgentNode(state) {
  const retrieved = await retrieveRagPassages({
    userId: state.userId,
    prompt: state.prompt,
    activeDocs: state.activeDocs || [],
  });

  if (retrieved.empty) {
    return {
      aiResponse:
        "### No Documents Uploaded Yet\n\nUpload a `.pdf`, `.txt`, or `.md` file using the paperclip button or drag-and-drop it onto the chat stage — then ask me anything grounded in your document. **No credits were deducted.**",
      ragSources: [],
      followUps: ["What file types work with Docs Nexus?"],
      modelUsed: "rag-no-docs",
      isStub: true,
    };
  }

  const modelUsed = resolveChatModel(state.tone);
  const llm = getGroqLLM({ model: modelUsed, temperature: 0.25, maxTokens: 2048 });
  const response = await llm.invoke([
    new SystemMessage(buildRagSystemPrompt(retrieved.contextText, state.tone)),
    new HumanMessage(state.prompt),
  ]);

  const { reply, followUps } = parseReplyAndFollowUps(response?.content);

  return {
    aiResponse: reply,
    ragSources: retrieved.ragSources,
    followUps,
    modelUsed,
    isStub: false,
  };
}
