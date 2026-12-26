import mongoose from "mongoose";
import { SystemMessage, HumanMessage } from "@langchain/core/messages";
import User from "../../auth/user.model.js";
import Conversation from "../../chat/conversation.model.js";
import Message from "../../chat/message.model.js";
import { invalidateConversationsCache } from "../../chat/chat.controller.js";
import {
  FALLBACK_GROQ_MODEL,
  getGroqLLM,
  getGroqModelName,
  isGroqConfigured,
  isRateLimitError,
  isReasoningParamError,
  RATE_LIMIT_PAYLOAD,
} from "../../../config/llmModels.js";
import { extractJsonObject } from "../utils/fileBuilders.js";

const DEBATE_COST = 3;

const PRESETS = {
  founder: [
    { id: "architect", name: "Architect", role: "Systems & feasibility", accent: "emerald" },
    { id: "skeptic", name: "Skeptic", role: "Risks, costs & failure modes", accent: "crimson" },
    { id: "growth", name: "Growth Lead", role: "Market pull & speed", accent: "cyan" },
  ],
  code: [
    { id: "speed", name: "Speed Hawk", role: "Latency & performance", accent: "emerald" },
    { id: "security", name: "Security Guard", role: "Attack surface & safety", accent: "crimson" },
    { id: "dx", name: "DX Minimalist", role: "Simplicity & maintainability", accent: "cyan" },
  ],
  strategy: [
    { id: "visionary", name: "Visionary", role: "Big-picture upside", accent: "emerald" },
    { id: "pragmatist", name: "Pragmatist", role: "Execution & constraints", accent: "cyan" },
    { id: "devil", name: "Devil's Advocate", role: "Hidden blind spots", accent: "crimson" },
  ],
};

function sendSse(res, event, data) {
  if (res.writableEnded) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  if (typeof res.flush === "function") res.flush();
}

async function streamPersonaTurn({ messages, signal, onToken, maxTokens = 250 }) {
  const model = FALLBACK_GROQ_MODEL || getGroqModelName();
  let stream;
  try {
    const llm = getGroqLLM({ model, temperature: 0.7, maxTokens });
    stream = await llm.stream(messages, { signal });
  } catch (err) {
    if (!isReasoningParamError(err)) throw err;
    const plain = getGroqLLM({
      model,
      temperature: 0.7,
      maxTokens,
      skipReasoningParams: true,
    });
    stream = await plain.stream(messages, { signal });
  }

  let text = "";
  for await (const chunk of stream) {
    const piece = typeof chunk?.content === "string" ? chunk.content : "";
    if (!piece) continue;
    text += piece;
    onToken(piece);
  }
  return text.trim();
}

async function invokeJudge(messages) {
  const model = FALLBACK_GROQ_MODEL || getGroqModelName();
  try {
    const llm = getGroqLLM({ model, temperature: 0.2, maxTokens: 420 });
    return await llm.invoke(messages);
  } catch (err) {
    if (!isReasoningParamError(err)) throw err;
    const plain = getGroqLLM({
      model,
      temperature: 0.2,
      maxTokens: 420,
      skipReasoningParams: true,
    });
    return await plain.invoke(messages);
  }
}

export async function runDebateStream(req, res) {
  if (!isGroqConfigured()) {
    return res.status(503).json({
      success: false,
      message: "Missing GROQ_API_KEY in server .env configuration.",
    });
  }

  const { topic, preset = "founder", customRoles, rounds = 1, conversationId } =
    req.body || {};

  const cleanTopic = String(topic || "").trim();
  if (!cleanTopic) {
    return res.status(400).json({ success: false, message: "Debate topic is required." });
  }

  const currentUser = await User.findById(req.user._id).lean();
  if (!currentUser || currentUser.credits < DEBATE_COST) {
    return res.status(402).json({
      success: false,
      message: `Insufficient credits (${currentUser?.credits ?? 0} remaining, ${DEBATE_COST} required).`,
    });
  }

  const totalRounds = Math.min(Math.max(Number(rounds) || 1, 1), 2);
  let personas = PRESETS[preset] || PRESETS.founder;
  if (Array.isArray(customRoles) && customRoles.length === 3) {
    const accents = ["emerald", "cyan", "crimson"];
    personas = customRoles.map((r, i) => ({
      id: `custom-${i}`,
      name: String(r.name || personas[i].name).slice(0, 24),
      role: String(r.role || personas[i].role).slice(0, 60),
      accent: accents[i],
    }));
  }

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") res.flushHeaders();

  const abortController = new AbortController();
  let clientClosed = false;
  req.on("close", () => {
    clientClosed = true;
    abortController.abort();
  });

  const turns = [];
  const startedAt = Date.now();

  try {
    for (let round = 1; round <= totalRounds; round += 1) {
      for (const persona of personas) {
        if (clientClosed) return res.end();

        const turnId = `r${round}-${persona.id}`;
        sendSse(res, "turn_start", {
          turnId,
          round,
          persona,
        });

        const briefHistory = turns
          .slice(-3)
          .map((t) => `${t.persona.name}: ${t.text.slice(0, 220)}`)
          .join("\n");

        const sysPrompt = `You are "${persona.name}" (${persona.role}) in a sharp, concise AI War Room debate.
Speak directly in 2-4 punchy sentences (under 110 words). Take a clear stance, respond briefly to prior points if present, and avoid filler.`;

        const userPrompt = briefHistory
          ? `Topic: ${cleanTopic}\n\nPrior points:\n${briefHistory}\n\nYour round ${round} argument:`
          : `Topic: ${cleanTopic}\n\nYour opening argument:`;

        const text = await streamPersonaTurn({
          messages: [new SystemMessage(sysPrompt), new HumanMessage(userPrompt)],
          signal: abortController.signal,
          maxTokens: 230,
          onToken: (token) => {
            if (!clientClosed) sendSse(res, "token", { turnId, text: token });
          },
        });

        const turnRecord = { turnId, round, persona, text };
        turns.push(turnRecord);
        sendSse(res, "turn_end", { turnId, text });
      }
    }

    if (clientClosed) return res.end();

    const transcript = turns
      .map((t) => `[R${t.round} ${t.persona.name}]: ${t.text.slice(0, 260)}`)
      .join("\n");

    const judgePrompt = `You are the neutral War Room Judge. Return ONLY valid JSON (no fences):
{
  "consensusScore": 72,
  "verdictTitle": "Short crisp title (max 8 words)",
  "recommendation": "2-sentence balanced conclusion",
  "strengths": ["Point 1", "Point 2"],
  "risks": ["Risk 1", "Risk 2"],
  "actionSteps": ["Step 1", "Step 2", "Step 3"]
}
consensusScore must be an integer 0-100.`;

    const judgeRes = await invokeJudge([
      new SystemMessage(judgePrompt),
      new HumanMessage(`Topic: ${cleanTopic}\n\nDebate:\n${transcript}`),
    ]);

    let verdict;
    try {
      const parsed = extractJsonObject(judgeRes?.content);
      verdict = {
        consensusScore: Math.min(100, Math.max(0, Math.round(Number(parsed.consensusScore) || 65))),
        verdictTitle: String(parsed.verdictTitle || "Balanced Verdict").slice(0, 80),
        recommendation: String(parsed.recommendation || "Proceed iteratively and validate key risks first.").slice(0, 400),
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 3).map(String) : [],
        risks: Array.isArray(parsed.risks) ? parsed.risks.slice(0, 3).map(String) : [],
        actionSteps: Array.isArray(parsed.actionSteps) ? parsed.actionSteps.slice(0, 3).map(String) : [],
      };
    } catch {
      verdict = {
        consensusScore: 68,
        verdictTitle: "Synthesized Verdict",
        recommendation: String(judgeRes?.content || "Validate assumptions with a small experiment first.").slice(0, 360),
        strengths: ["Clear trade-offs surfaced"],
        risks: ["Execution complexity needs monitoring"],
        actionSteps: ["Run a focused pilot", "Measure key metrics", "Iterate on feedback"],
      };
    }

    sendSse(res, "verdict", { verdict });

    const debateData = {
      topic: cleanTopic,
      preset,
      rounds: totalRounds,
      personas,
      turns,
      verdict,
      durationMs: Date.now() - startedAt,
    };

    let targetConversationId = conversationId;
    if (targetConversationId && mongoose.Types.ObjectId.isValid(targetConversationId)) {
      const exists = await Conversation.exists({
        _id: targetConversationId,
        userId: req.user._id,
      });
      if (!exists) targetConversationId = null;
    } else {
      targetConversationId = null;
    }

    let savedMessage = null;
    if (targetConversationId) {
      const summaryMd = `### War Room Verdict: ${verdict.verdictTitle}\n\n**Topic:** ${cleanTopic}\n\n${verdict.recommendation}`;
      savedMessage = await Message.create({
        conversationId: targetConversationId,
        role: "assistant",
        content: summaryMd,
        agentUsed: "debate",
        creativeMeta: { kind: "debate", debateData },
        meta: {
          model: FALLBACK_GROQ_MODEL || getGroqModelName(),
          credits: DEBATE_COST,
          durationMs: debateData.durationMs,
        },
      });
      await Conversation.updateOne(
        { _id: targetConversationId },
        { $set: { updatedAt: new Date() } }
      );
      await invalidateConversationsCache(req.user.id);
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $inc: { credits: -DEBATE_COST } },
      { new: true }
    )
      .select("credits")
      .lean();

    sendSse(res, "done", {
      creditsUsed: DEBATE_COST,
      credits: Math.max(0, updatedUser?.credits ?? currentUser.credits - DEBATE_COST),
      debateData,
      message: savedMessage,
    });
    return res.end();
  } catch (err) {
    if (clientClosed || err?.name === "AbortError") {
      return res.end();
    }
    console.error("[debate] error:", err?.message || err);
    if (isRateLimitError(err)) {
      sendSse(res, "error", RATE_LIMIT_PAYLOAD);
    } else {
      sendSse(res, "error", {
        error: err?.message || "War Room debate failed. No credits were deducted.",
        retryable: true,
      });
    }
    return res.end();
  }
}
