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

const FLOW_DEFINITIONS = {
  startup: {
    id: "startup",
    title: "Startup Launch Kit",
    credits: 4,
    steps: [
      {
        id: "market",
        label: "Market Angle",
        optional: false,
        maxTokens: 320,
        prompt: (goal) =>
          `Define a crisp market angle, ICP, unique value proposition, and pricing wedge for: "${goal}". Use tight Markdown bullets (under 180 words).`,
      },
      {
        id: "plan",
        label: "30-Day Execution Plan",
        optional: true,
        maxTokens: 360,
        prompt: (goal, prev) =>
          `Based on this market angle:\n${prev.slice(0, 500)}\n\nWrite a sharp Week 1–4 execution plan for "${goal}". Concise bullets only (under 200 words).`,
      },
      {
        id: "pitch",
        label: "5-Slide Pitch Outline",
        optional: true,
        maxTokens: 360,
        prompt: (goal, prev) =>
          `Based on prior context:\n${prev.slice(0, 500)}\n\nDraft a punchy 5-slide pitch deck outline for "${goal}" (Problem, Solution, Market, Traction Plan, Ask). Under 200 words.`,
      },
    ],
  },
  blueprint: {
    id: "blueprint",
    title: "Full-Stack Blueprint",
    credits: 4,
    steps: [
      {
        id: "spec",
        label: "System Spec",
        optional: false,
        maxTokens: 340,
        prompt: (goal) =>
          `Write a crisp system architecture spec (frontend, API routes, DB schema, key edge cases) for: "${goal}". Under 190 words.`,
      },
      {
        id: "ui",
        label: "Interactive UI Prototype",
        optional: true,
        maxTokens: 450,
        prompt: (goal, prev) =>
          `Based on:\n${prev.slice(0, 400)}\n\nOutput ONLY a compact self-contained HTML document (<!doctype html>...</html>) with inline dark emerald CSS and minimal interactive JS demonstrating "${goal}". No markdown fences outside HTML.`,
      },
      {
        id: "audit",
        label: "Security & Perf Audit",
        optional: true,
        maxTokens: 300,
        prompt: (goal, prev) =>
          `Review this build concept for "${goal}":\n${prev.slice(0, 400)}\n\nList top 3 security risks and top 3 performance optimizations as concise bullets.`,
      },
    ],
  },
  study: {
    id: "study",
    title: "Deep Study Pack",
    credits: 3,
    steps: [
      {
        id: "brief",
        label: "Core Concept Brief",
        optional: false,
        maxTokens: 320,
        prompt: (goal) =>
          `Write a crystal-clear concept brief with core intuition, key formula/rule, and one real-world example for: "${goal}". Under 190 words.`,
      },
      {
        id: "flashcards",
        label: "Active-Recall Flashcards",
        optional: true,
        maxTokens: 420,
        prompt: (goal, prev) =>
          `Using:\n${prev.slice(0, 450)}\n\nReturn ONLY a valid JSON object (no fences): {"cards":[{"question":"...","answer":"...","tip":"..."}]} with 4 crisp active-recall flashcards for "${goal}".`,
      },
      {
        id: "mindmap",
        label: "Mind Map Tree",
        optional: true,
        maxTokens: 420,
        prompt: (goal, prev) =>
          `Using:\n${prev.slice(0, 400)}\n\nReturn ONLY valid JSON (no fences): {"root":{"id":"root","label":"${goal.slice(0, 28)}","summary":"Core topic"},"branches":[{"id":"b1","label":"Branch","colorKey":"emerald","summary":"Short note","children":[{"id":"b1c1","label":"Item","summary":"Short note"}]}]} with 4 branches and 2 children each.`,
      },
    ],
  },
};

function sendSse(res, event, data) {
  if (res.writableEnded) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  if (typeof res.flush === "function") res.flush();
}

async function runStepStream(promptText, maxTokens, signal, onToken) {
  const model = FALLBACK_GROQ_MODEL || getGroqModelName();
  const messages = [
    new SystemMessage("You are Nebula AI's Flow Runner. Be concise, structured, and high-signal."),
    new HumanMessage(promptText),
  ];

  let stream;
  try {
    const llm = getGroqLLM({ model, temperature: 0.45, maxTokens });
    stream = await llm.stream(messages, { signal });
  } catch (err) {
    if (!isReasoningParamError(err)) throw err;
    const plain = getGroqLLM({
      model,
      temperature: 0.45,
      maxTokens,
      skipReasoningParams: true,
    });
    stream = await plain.stream(messages, { signal });
  }

  let output = "";
  for await (const chunk of stream) {
    const piece = typeof chunk?.content === "string" ? chunk.content : "";
    if (!piece) continue;
    output += piece;
    onToken(piece);
  }
  return output.trim();
}

export async function runFlowStream(req, res) {
  if (!isGroqConfigured()) {
    return res.status(503).json({
      success: false,
      message: "Missing GROQ_API_KEY in server .env configuration.",
    });
  }

  const { flowId = "startup", goal, enabledSteps, conversationId } = req.body || {};
  const flow = FLOW_DEFINITIONS[flowId];
  if (!flow) {
    return res.status(400).json({ success: false, message: "Unknown flow ID." });
  }

  const cleanGoal = String(goal || "").trim();
  if (!cleanGoal) {
    return res.status(400).json({ success: false, message: "Flow goal is required." });
  }

  const currentUser = await User.findById(req.user._id).lean();
  if (!currentUser || currentUser.credits < flow.credits) {
    return res.status(402).json({
      success: false,
      message: `Insufficient credits (${currentUser?.credits ?? 0} remaining, ${flow.credits} required).`,
    });
  }

  const activeSteps = flow.steps.filter(
    (s) => !s.optional || !Array.isArray(enabledSteps) || enabledSteps.includes(s.id)
  );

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

  const startedAt = Date.now();
  const outputs = [];
  let flashcards = null;
  let mindMapData = null;
  let prototypeHtml = null;

  try {
    let prevText = "";
    for (const step of activeSteps) {
      if (clientClosed) return res.end();
      sendSse(res, "step_start", { stepId: step.id, label: step.label });

      const text = await runStepStream(
        step.prompt(cleanGoal, prevText),
        step.maxTokens,
        abortController.signal,
        (token) => {
          if (!clientClosed) sendSse(res, "step_token", { stepId: step.id, text: token });
        }
      );

      prevText = text;
      outputs.push({ id: step.id, label: step.label, content: text });

      if (step.id === "flashcards") {
        try {
          const parsed = extractJsonObject(text);
          if (Array.isArray(parsed?.cards)) {
            flashcards = parsed.cards.slice(0, 6).map((c) => ({
              question: String(c.question || "").slice(0, 200),
              answer: String(c.answer || "").slice(0, 300),
              tip: String(c.tip || "").slice(0, 140),
            }));
          }
        } catch {
          flashcards = null;
        }
      }

      if (step.id === "mindmap") {
        try {
          const parsed = extractJsonObject(text);
          if (parsed?.root && Array.isArray(parsed?.branches)) {
            mindMapData = parsed;
          }
        } catch {
          mindMapData = null;
        }
      }

      if (step.id === "ui") {
        const cleaned = text
          .replace(/^```html\s*/i, "")
          .replace(/^```\s*/i, "")
          .replace(/\s*```$/i, "")
          .trim();
        if (/<html|<!doctype|<div|<main/i.test(cleaned)) {
          prototypeHtml = cleaned;
        }
      }

      sendSse(res, "step_done", {
        stepId: step.id,
        label: step.label,
        content: text,
      });
    }

    if (clientClosed) return res.end();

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
      const md = `### ${flow.title}: ${cleanGoal}\n\n${outputs
        .filter((o) => o.id !== "flashcards" && o.id !== "mindmap" && o.id !== "ui")
        .map((o) => `#### ${o.label}\n${o.content}`)
        .join("\n\n")}`;

      const creativeMeta = flashcards
        ? { kind: "flashcards", cards: flashcards, title: cleanGoal }
        : { kind: "flow", flowId, goal: cleanGoal, steps: outputs };

      savedMessage = await Message.create({
        conversationId: targetConversationId,
        role: "assistant",
        content: md.trim() || `Completed **${flow.title}** for "${cleanGoal}".`,
        agentUsed: "flow",
        creativeMeta,
        artifact: prototypeHtml
          ? {
              id: `flow-ui-${Date.now()}`,
              type: "code",
              title: cleanGoal.slice(0, 32),
              files: [{ name: "index.html", language: "html", content: prototypeHtml }],
            }
          : null,
        meta: {
          model: FALLBACK_GROQ_MODEL || getGroqModelName(),
          credits: flow.credits,
          durationMs: Date.now() - startedAt,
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
      { $inc: { credits: -flow.credits } },
      { new: true }
    )
      .select("credits")
      .lean();

    sendSse(res, "done", {
      flowId,
      title: flow.title,
      outputs,
      flashcards,
      mindMapData,
      prototypeHtml,
      creditsUsed: flow.credits,
      credits: Math.max(0, updatedUser?.credits ?? currentUser.credits - flow.credits),
      durationMs: Date.now() - startedAt,
      message: savedMessage,
    });
    return res.end();
  } catch (err) {
    if (clientClosed || err?.name === "AbortError") {
      return res.end();
    }
    console.error("[flow] error:", err?.message || err);
    if (isRateLimitError(err)) {
      sendSse(res, "error", RATE_LIMIT_PAYLOAD);
    } else {
      sendSse(res, "error", {
        error: err?.message || "Flow execution failed. No credits were deducted.",
        retryable: true,
      });
    }
    return res.end();
  }
}
