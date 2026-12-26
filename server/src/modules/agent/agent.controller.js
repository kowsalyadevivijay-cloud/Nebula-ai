import mongoose from "mongoose";
import { SystemMessage, HumanMessage, AIMessage } from "@langchain/core/messages";
import User from "../auth/user.model.js";
import Conversation from "../chat/conversation.model.js";
import Message from "../chat/message.model.js";
import { invalidateConversationsCache } from "../chat/chat.controller.js";
import { nebulaGraph } from "./graph/graph.js";
import { resolveAgentFast } from "./graph/router.js";
import { searchAgentNode } from "./agents/search.agent.js";
import {
  buildSystemPrompt,
  FOLLOWUP_DELIMITER,
  parseReplyAndFollowUps,
} from "./agents/chat.agent.js";
import {
  buildRagSystemPrompt,
  retrieveRagPassages,
} from "./agents/rag.agent.js";
import { addMessage, getMemory } from "../../config/memory.js";
import {
  getGroqLLM,
  isGroqConfigured,
  isRateLimitError,
  isReasoningParamError,
  RATE_LIMIT_PAYLOAD,
  resolveChatModel,
} from "../../config/llmModels.js";

const CREDIT_COSTS = {
  chat: 1,
  search: 2,
  rag: 2,
  coding: 3,
  pdf: 5,
  ppt: 5,
  vision: 5,
};

function sendSse(res, event, data) {
  if (res.writableEnded) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  if (typeof res.flush === "function") {
    res.flush();
  }
}

export async function runAgentChat(req, res, next) {
  try {
    if (!isGroqConfigured()) {
      return res.status(503).json({
        success: false,
        message: "Missing GROQ_API_KEY in server .env configuration.",
      });
    }

    const {
      prompt,
      conversationId,
      selectedAgent = "auto",
      tone = "friendly",
      replyLanguage = "auto",
      activeDocs = [],
    } = req.body || {};

    if (typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        success: false,
        message: "Prompt is required.",
      });
    }

    if (
      typeof conversationId !== "string" ||
      !mongoose.Types.ObjectId.isValid(conversationId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid conversationId is required.",
      });
    }

    const readStart = Date.now();
    const [conversation, currentUser] = await Promise.all([
      Conversation.findOne({ _id: conversationId, userId: req.user._id }),
      User.findById(req.user._id).lean(),
    ]);
    const readMs = Date.now() - readStart;

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: "User account not found.",
      });
    }

    const requestedAgent = String(selectedAgent || "auto").toLowerCase();
    const minRequired = requestedAgent === "auto" ? 1 : CREDIT_COSTS[requestedAgent] || 1;
    if (currentUser.credits < minRequired) {
      return res.status(402).json({
        success: false,
        message: `Insufficient credits (${currentUser.credits} remaining, ${minRequired} required).`,
      });
    }

    const trimmedPrompt = prompt.trim();
    const startedAt = Date.now();
    console.log(`[agent] start (agent=${requestedAgent}, tone=${String(tone || "concise")})`);
    console.log(`[agent] redis+mongo read (${readMs}ms)`);

    const result = await nebulaGraph.invoke({
      prompt: trimmedPrompt,
      conversationId,
      userId: req.user.id,
      agent: requestedAgent,
      selectedAgent: requestedAgent,
      tone: String(tone || "friendly"),
      replyLanguage: String(replyLanguage || "auto"),
      activeDocs: Array.isArray(activeDocs) ? activeDocs : [],
    });

    const durationMs = Date.now() - startedAt;
    console.log(`[agent] done (${durationMs}ms)`);
    const agentUsed = result.agent || "chat";
    const isStub = Boolean(result.isStub);
    const creditsUsed = isStub ? 0 : CREDIT_COSTS[agentUsed] || CREDIT_COSTS.chat;
    const reply = result.aiResponse || "";
    const followUps = Array.isArray(result.followUps) ? result.followUps : [];
    const sources = Array.isArray(result.sources) ? result.sources : [];
    const ragSources = Array.isArray(result.ragSources) ? result.ragSources : [];
    const images = Array.isArray(result.images) ? result.images : [];
    const artifact = result.artifact || null;
    const fileDownload = result.fileDownload || null;
    const modelUsed = result.modelUsed || "";
    const memoryCount = Number(result.memoryCount) || 0;

    const [, assistantMessage] = await Promise.all([
      Message.create({
        conversationId,
        role: "user",
        content: trimmedPrompt,
        agentUsed: requestedAgent,
      }),
      Message.create({
        conversationId,
        role: "assistant",
        content: reply,
        agentUsed,
        sources,
        ragSources,
        images,
        artifact,
        fileDownload,
        followUps,
        meta: {
          model: modelUsed,
          credits: creditsUsed,
          durationMs,
          memoryCount,
          routedFrom: requestedAgent,
          tone: String(tone || "concise"),
        },
      }),
    ]);

    let updatedCredits = currentUser.credits;
    const bgWrites = [
      addMessage(conversationId, "user", trimmedPrompt).then(() =>
        addMessage(conversationId, "assistant", reply)
      ),
      Conversation.updateOne({ _id: conversationId }, { $set: { updatedAt: new Date() } }),
      invalidateConversationsCache(req.user.id),
    ];

    if (creditsUsed > 0) {
      const updatedUser = await User.findByIdAndUpdate(
        req.user._id,
        { $inc: { credits: -creditsUsed } },
        { new: true }
      ).lean();
      if (updatedUser) {
        updatedCredits = Math.max(0, updatedUser.credits);
      }
    }

    await Promise.all(bgWrites);

    return res.status(200).json({
      success: true,
      reply,
      agentUsed,
      routedFrom: requestedAgent,
      modelUsed,
      durationMs,
      memoryCount,
      creditsUsed,
      credits: updatedCredits,
      followUps,
      sources,
      ragSources,
      images,
      artifact,
      fileDownload,
      message: assistantMessage,
    });
  } catch (err) {
    if (isRateLimitError(err)) {
      return res.status(429).json({
        success: false,
        ...RATE_LIMIT_PAYLOAD,
      });
    }
    console.error("[agent] runAgentChat error:", err?.message || err);
    return res.status(502).json({
      success: false,
      retryable: true,
      message: err?.message || "Agent generation failed. No credits were deducted.",
    });
  }
}

export async function streamAgentChat(req, res) {
  if (!isGroqConfigured()) {
    return res.status(503).json({
      success: false,
      message: "Missing GROQ_API_KEY in server .env configuration.",
    });
  }

  const {
    prompt,
    conversationId,
    selectedAgent = "auto",
    tone = "friendly",
    replyLanguage = "auto",
    activeDocs = [],
  } = req.body || {};

  if (typeof prompt !== "string" || !prompt.trim()) {
    return res.status(400).json({ success: false, message: "Prompt is required." });
  }

  if (
    typeof conversationId !== "string" ||
    !mongoose.Types.ObjectId.isValid(conversationId)
  ) {
    return res.status(400).json({ success: false, message: "Valid conversationId is required." });
  }

  const trimmedPrompt = prompt.trim();
  const requestedAgent = String(selectedAgent || "auto").toLowerCase();
  const startedAt = Date.now();
  console.log(`[agent] start (agent=${requestedAgent}, tone=${String(tone || "concise")})`);

  let conversation;
  let currentUser;
  let history;
  try {
    [conversation, currentUser, history] = await Promise.all([
      Conversation.findOne({ _id: conversationId, userId: req.user._id }).lean(),
      User.findById(req.user._id).lean(),
      getMemory(conversationId),
    ]);
  } catch (err) {
    console.error("[agent] redis+mongo read error:", err.message);
    return res.status(503).json({
      success: false,
      retryable: true,
      message: "Database or Redis timed out before streaming started.",
    });
  }
  console.log(`[agent] redis+mongo read (${Date.now() - startedAt}ms)`);

  if (!conversation) {
    return res.status(404).json({ success: false, message: "Conversation not found." });
  }
  if (!currentUser) {
    return res.status(404).json({ success: false, message: "User account not found." });
  }

  const resolvedAgent = await resolveAgentFast(trimmedPrompt, requestedAgent);
  if (
    resolvedAgent !== "chat" &&
    resolvedAgent !== "search" &&
    resolvedAgent !== "rag"
  ) {
    return res.status(200).json({
      streamable: false,
      resolvedAgent,
    });
  }

  const creditsNeeded = CREDIT_COSTS[resolvedAgent] || 1;
  if (currentUser.credits < creditsNeeded) {
    return res.status(402).json({
      success: false,
      message: `Insufficient credits (${currentUser.credits} remaining, ${creditsNeeded} required).`,
    });
  }

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }

  const abortController = new AbortController();
  let clientClosed = false;
  req.on("close", () => {
    clientClosed = true;
    abortController.abort();
  });

  try {
    let sources = [];
    let ragSources = [];
    let images = [];
    let searchResults = "";
    let systemPromptText = "";

    if (resolvedAgent === "search") {
      const searchState = await searchAgentNode({ prompt: trimmedPrompt });
      if (searchState.isStub) {
        sendSse(res, "meta", {
          agentUsed: "search",
          routedFrom: requestedAgent,
          modelUsed: searchState.modelUsed,
          sources: [],
          ragSources: [],
          images: [],
          memoryCount: history.length,
        });
        sendSse(res, "delta", { text: searchState.aiResponse });
        sendSse(res, "done", {
          reply: searchState.aiResponse,
          agentUsed: "search",
          routedFrom: requestedAgent,
          modelUsed: searchState.modelUsed,
          durationMs: Date.now() - startedAt,
          memoryCount: history.length,
          creditsUsed: 0,
          credits: currentUser.credits,
          followUps: searchState.followUps || [],
          sources: [],
          ragSources: [],
          images: [],
        });
        return res.end();
      }
      sources = searchState.sources || [];
      images = searchState.images || [];
      searchResults = searchState.searchResults || "";
    }

    if (resolvedAgent === "rag") {
      const retrieved = await retrieveRagPassages({
        userId: req.user.id,
        prompt: trimmedPrompt,
        activeDocs: Array.isArray(activeDocs) ? activeDocs : [],
      });
      if (retrieved.empty) {
        const notice =
          "### No Documents Uploaded Yet\n\nUpload a `.pdf`, `.txt`, or `.md` file using the paperclip button or drag-and-drop it onto the chat stage — then ask me anything grounded in your document. **No credits were deducted.**";
        sendSse(res, "meta", {
          agentUsed: "rag",
          routedFrom: requestedAgent,
          modelUsed: "rag-no-docs",
          sources: [],
          ragSources: [],
          images: [],
          memoryCount: history.length,
        });
        sendSse(res, "delta", { text: notice });
        sendSse(res, "done", {
          reply: notice,
          agentUsed: "rag",
          routedFrom: requestedAgent,
          modelUsed: "rag-no-docs",
          durationMs: Date.now() - startedAt,
          memoryCount: history.length,
          creditsUsed: 0,
          credits: currentUser.credits,
          followUps: ["What file types work with Docs Nexus?"],
          sources: [],
          ragSources: [],
          images: [],
        });
        return res.end();
      }
      ragSources = retrieved.ragSources || [];
      systemPromptText = buildRagSystemPrompt(retrieved.contextText, tone);
    } else {
      systemPromptText = buildSystemPrompt(tone, searchResults, replyLanguage);
    }

    const modelUsed = resolveChatModel(tone);
    const messages = [new SystemMessage(systemPromptText)];
    for (const item of history) {
      if (item.role === "user") messages.push(new HumanMessage(item.content));
      else if (item.role === "assistant") messages.push(new AIMessage(item.content));
    }
    messages.push(new HumanMessage(trimmedPrompt));

    sendSse(res, "meta", {
      agentUsed: resolvedAgent,
      routedFrom: requestedAgent,
      modelUsed,
      sources,
      ragSources,
      images,
      memoryCount: history.length,
    });

    let stream;
    try {
      const llm = getGroqLLM({ model: modelUsed, temperature: 0.6, maxTokens: 2048 });
      stream = await llm.stream(messages, { signal: abortController.signal });
    } catch (firstErr) {
      if (isReasoningParamError(firstErr)) {
        console.warn("[agent] retrying stream without reasoning params");
        const plainLlm = getGroqLLM({
          model: modelUsed,
          temperature: 0.6,
          maxTokens: 2048,
          skipReasoningParams: true,
        });
        stream = await plainLlm.stream(messages, { signal: abortController.signal });
      } else {
        throw firstErr;
      }
    }

    let fullRaw = "";
    let emittedLen = 0;
    let markerReached = false;
    let firstChunkLogged = false;

    for await (const chunk of stream) {
      if (clientClosed) break;
      const piece = typeof chunk?.content === "string" ? chunk.content : "";
      if (!piece) continue;
      if (!firstChunkLogged) {
        firstChunkLogged = true;
        console.log(`[agent] groq first chunk (${Date.now() - startedAt}ms)`);
      }
      fullRaw += piece;

      if (!markerReached) {
        const idx = fullRaw.indexOf(FOLLOWUP_DELIMITER);
        if (idx !== -1) {
          markerReached = true;
          const tail = fullRaw.slice(emittedLen, idx);
          if (tail) sendSse(res, "delta", { text: tail });
          emittedLen = idx;
        } else {
          const safeEnd = Math.max(emittedLen, fullRaw.length - FOLLOWUP_DELIMITER.length);
          const safeText = fullRaw.slice(emittedLen, safeEnd);
          if (safeText) {
            sendSse(res, "delta", { text: safeText });
            emittedLen = safeEnd;
          }
        }
      }
    }

    if (clientClosed) {
      return res.end();
    }

    const { reply, followUps } = parseReplyAndFollowUps(fullRaw);
    if (!markerReached && reply.length > emittedLen) {
      sendSse(res, "delta", { text: reply.slice(emittedLen) });
    }

    const durationMs = Date.now() - startedAt;
    console.log(`[agent] done (${durationMs}ms)`);
    const creditsUsed = CREDIT_COSTS[resolvedAgent] || CREDIT_COSTS.chat;
    const estimatedCredits = Math.max(0, currentUser.credits - creditsUsed);
    const messageId = new mongoose.Types.ObjectId();

    sendSse(res, "done", {
      reply,
      agentUsed: resolvedAgent,
      routedFrom: requestedAgent,
      modelUsed,
      durationMs,
      memoryCount: history.length,
      creditsUsed,
      credits: estimatedCredits,
      followUps,
      sources,
      ragSources,
      images,
      messageId: messageId.toString(),
    });
    res.end();

    Promise.all([
      Message.create({
        conversationId,
        role: "user",
        content: trimmedPrompt,
        agentUsed: requestedAgent,
      }),
      Message.create({
        _id: messageId,
        conversationId,
        role: "assistant",
        content: reply,
        agentUsed: resolvedAgent,
        sources,
        ragSources,
        images,
        followUps,
        meta: {
          model: modelUsed,
          credits: creditsUsed,
          durationMs,
          memoryCount: history.length,
          routedFrom: requestedAgent,
          tone: String(tone || "concise"),
        },
      }),
      addMessage(conversationId, "user", trimmedPrompt).then(() =>
        addMessage(conversationId, "assistant", reply)
      ),
      User.findByIdAndUpdate(req.user._id, { $inc: { credits: -creditsUsed } }),
      Conversation.updateOne({ _id: conversationId }, { $set: { updatedAt: new Date() } }),
      invalidateConversationsCache(req.user.id),
    ]).catch((err) => {
      console.error("[stream] Post-flush persistence error:", err.message);
    });
  } catch (err) {
    if (clientClosed || err?.name === "AbortError") {
      return res.end();
    }
    const status = err?.status || err?.statusCode || err?.response?.status;
    console.error(`[agent] stream error (${status || "err"}):`, err?.message || err);
    if (isRateLimitError(err)) {
      sendSse(res, "error", { status: 429, ...RATE_LIMIT_PAYLOAD });
    } else {
      const msg = err?.message || "Streaming failed. Please retry.";
      sendSse(res, "error", {
        status: status || 500,
        error: status ? `HTTP ${status}: ${msg}` : msg,
        retryable: true,
      });
    }
    return res.end();
  }
}
