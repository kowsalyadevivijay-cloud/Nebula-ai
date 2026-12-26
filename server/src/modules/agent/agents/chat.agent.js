import { SystemMessage, HumanMessage, AIMessage } from "@langchain/core/messages";
import { getGroqLLM, resolveChatModel } from "../../../config/llmModels.js";
import { getMemory } from "../../../config/memory.js";

const TONE_GUIDANCE = {
  friendly: "Speak like a warm, patient, encouraging mentor and friend. Break hard ideas into simple steps, celebrate progress naturally without cheesy hype, and never sound blunt or robotic.",
  concise: "Keep answers direct, crisp, and bulleted while remaining polite and approachable.",
  "deep-dive": "Give a thorough, structured deep dive with clear reasoning, examples, and trade-offs in a supportive tone.",
  deep: "Give a thorough, structured deep dive with clear reasoning, examples, and trade-offs in a supportive tone.",
  eli5: "Explain simply like a kind friend teaching a beginner — warm analogies, zero jargon, clear steps.",
  creative: "Use a vivid, imaginative, engaging tone with memorable phrasing.",
  "code-master": "Prioritize production-grade technical rigor, clean architecture, and runnable code blocks with patient explanations.",
  codemaster: "Prioritize production-grade technical rigor, clean architecture, and runnable code blocks with patient explanations.",
  "roast-mode": "Be witty, playful, and sharply honest while staying supportive and genuinely helpful.",
  roast: "Be witty, playful, and sharply honest while staying supportive and genuinely helpful.",
};

const LANGUAGE_GUIDANCE = {
  auto: "Naturally mirror the user's language and script: English prompt -> warm simple English; Tanglish prompt -> friendly Tanglish; Tamil script -> clear Tamil.",
  en: "Reply in warm, easy-to-read plain English with short paragraphs and clear examples.",
  tanglish: "Reply in natural, friendly conversational Tanglish (Tamil written in English letters) — clear and welcoming for students and beginners.",
  ta: "Reply in clear, natural, respectful Tamil script.",
};

export const FOLLOWUP_DELIMITER = "<<<FOLLOW_UPS>>>";

const AGENT_PHASE_INFO = {
  rag: "Document RAG Vector Search",
};

export function buildSystemPrompt(tone = "friendly", searchResults = "", replyLanguage = "auto") {
  const toneKey = String(tone || "friendly").toLowerCase();
  const toneInstruction = TONE_GUIDANCE[toneKey] || TONE_GUIDANCE.friendly;
  const langKey = String(replyLanguage || "auto").toLowerCase();
  const langInstruction = LANGUAGE_GUIDANCE[langKey] || LANGUAGE_GUIDANCE.auto;

  const searchBlock = searchResults
    ? `\nLive web search results (cite exact clickable Markdown links [Title](URL) where relevant, and do not fabricate facts or URLs):\n${searchResults}\n`
    : "";

  return `You are Nebula AI, a warm, supportive, beginner-welcoming multi-agent companion.
Tone mode: ${toneInstruction}
Language mode: ${langInstruction}
${searchBlock}
Formatting rules:
- For short greetings or casual one-liners, respond naturally and warmly without unnecessary headers.
- For detailed or technical answers, use clean Markdown (#/## headings, bullet lists, tables where helpful, and fenced code blocks with explicit language tags).
- Never use cold or intimidating technical jargon when a clear everyday explanation works.
- At the very end of your response, append this exact marker on a new line followed by a JSON array of up to 4 short, friendly next-step prompts the user might tap next (e.g., "Explain simpler", "Tanglish-la sollu", "Turn into a PDF", "Quiz me on this"):
${FOLLOWUP_DELIMITER}
["Follow-up 1", "Follow-up 2", "Follow-up 3"]
Only include the JSON array after the marker. Keep each follow-up under 48 characters.`;
}

export function parseReplyAndFollowUps(rawContent) {
  const text = typeof rawContent === "string" ? rawContent : String(rawContent || "");
  const markerIdx = text.indexOf(FOLLOWUP_DELIMITER);

  if (markerIdx === -1) {
    return { reply: text.trim(), followUps: [] };
  }

  const reply = text.slice(0, markerIdx).trim();
  const trailing = text.slice(markerIdx + FOLLOWUP_DELIMITER.length).trim();

  let followUps = [];
  try {
    const jsonMatch = trailing.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (Array.isArray(parsed)) {
        followUps = parsed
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

export async function chatAgentNode(state) {
  const history = await getMemory(state.conversationId);
  const modelUsed = resolveChatModel(state.tone);
  const llm = getGroqLLM({ model: modelUsed, temperature: 0.6, maxTokens: 2048 });

  const messages = [
    new SystemMessage(
      buildSystemPrompt(state.tone, state.searchResults, state.replyLanguage)
    ),
  ];

  for (const item of history) {
    if (item.role === "user") {
      messages.push(new HumanMessage(item.content));
    } else if (item.role === "assistant") {
      messages.push(new AIMessage(item.content));
    }
  }

  messages.push(new HumanMessage(state.prompt));

  const response = await llm.invoke(messages);
  const { reply, followUps } = parseReplyAndFollowUps(response?.content);

  return {
    aiResponse: reply || "I'm ready — could you rephrase that slightly?",
    followUps,
    modelUsed,
    memoryCount: history.length,
    isStub: false,
  };
}

export async function phasePreviewNode(state) {
  const label = AGENT_PHASE_INFO[state.agent] || `The "${state.agent}" agent`;
  return {
    aiResponse: `### Preview Notice\n\n**${label}** isn't wired up yet in Phase 5, so **no credits were deducted** for this request.\n\nSwitch to **Auto**, **Chat**, **Search**, **Coding**, **PDF**, **PPT**, or **Image** to run live agents right now!`,
    followUps: [
      "Answer this using the Chat agent instead",
      "Generate a styled PDF report instead",
      "Create an AI image variation",
    ],
    modelUsed: "phase-preview",
    memoryCount: 0,
    isStub: true,
  };
}
