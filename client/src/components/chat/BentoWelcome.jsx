import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  FileText,
  HeartHandshake,
  Code2,
  Presentation,
  Dices,
  Sparkles,
  X,
  Compass,
} from "lucide-react";
import AgentOrb from "../common/AgentOrb";
import { dismissQuestStrip, setQuickTourOpen } from "../../store/slices/uiSlice";
import { playTick } from "../../utils/sound";

const STARTER_CARDS = [
  {
    agent: "pdf",
    title: "Study Notes & Exam PDF",
    subtitle: "10th/12th important questions, answers & quick revision notes.",
    prompt: "Create a 10 page 12th Tamil important public exam questions PDF with answers.",
    credits: 5,
    icon: FileText,
    accent: "text-amber-400 bg-amber-500/12 border-amber-500/25",
  },
  {
    agent: "chat",
    title: "Explain Like a Friend",
    subtitle: "Break any tricky topic down simply — in English or Tanglish.",
    prompt: "Explain recursion simply with a real-life example in friendly Tanglish.",
    credits: 1,
    icon: HeartHandshake,
    accent: "text-sky-400 bg-sky-500/12 border-sky-500/25",
  },
  {
    agent: "coding",
    title: "Build a Cool Mini App",
    subtitle: "See a working interactive webpage right beside our chat.",
    prompt: "Build a sleek study Pomodoro timer with break reminders and progress ring.",
    credits: 3,
    icon: Code2,
    accent: "text-violet-400 bg-violet-500/12 border-violet-500/25",
  },
  {
    agent: "ppt",
    title: "Pitch Deck in Seconds",
    subtitle: "Turn any rough idea into crisp, presentation-ready slides.",
    prompt: "Create a 6-slide presentation on renewable energy for college seminar.",
    credits: 5,
    icon: Presentation,
    accent: "text-orange-400 bg-orange-500/12 border-orange-500/25",
  },
];

const SURPRISE_PROMPTS = [
  { agent: "coding", prompt: "Build an interactive quiz game for space trivia lovers." },
  { agent: "pdf", prompt: "Make a 4 page quick revision PDF on Newton's laws with examples." },
  { agent: "vision", prompt: "A peaceful treehouse library glowing warmly in gentle evening rain." },
  { agent: "ppt", prompt: "Create a fun 5-slide pitch deck for a smart water bottle startup." },
  { agent: "chat", prompt: "Teach me Big-O notation like I'm brand new to coding." },
];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function StarterCard({ card, onSelect }) {
  const [spot, setSpot] = useState({ x: 50, y: 50, active: false });
  const Icon = card.icon;

  return (
    <button
      type="button"
      onClick={() => onSelect(card.prompt, card.agent)}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setSpot({
          x: ((e.clientX - rect.left) / rect.width) * 100,
          y: ((e.clientY - rect.top) / rect.height) * 100,
          active: true,
        });
      }}
      onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
      className="tilt-card glass-panel relative overflow-hidden rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-0.5"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: spot.active ? 1 : 0,
          background: `radial-gradient(240px circle at ${spot.x}% ${spot.y}%, rgba(56,189,248,0.14), transparent 60%)`,
        }}
      />
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl border ${card.accent}`}>
          <Icon className="h-4.5 w-4.5" />
        </div>
        <span
          title="Credits used for this tool — basic chat stays light!"
          className="tabular-nums rounded-full border border-[var(--glass-border)] bg-white/40 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-white/[0.04] dark:text-slate-300"
        >
          {card.credits} cr
        </span>
      </div>
      <div className="relative z-10 mt-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{card.title}</h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {card.subtitle}
        </p>
      </div>
    </button>
  );
}

export default function BentoWelcome({ onPickPrompt }) {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.user.user);
  const { selectedAgent, soundEnabled, questDismissed } = useSelector((state) => state.ui);
  const [spinning, setSpinning] = useState(false);

  const firstName = (user?.name || "").trim().split(" ")[0] || "friend";

  function handleSurprise() {
    playTick(soundEnabled);
    setSpinning(true);
    const pick = SURPRISE_PROMPTS[Math.floor(Math.random() * SURPRISE_PROMPTS.length)];
    onPickPrompt?.(pick.prompt, pick.agent);
    setTimeout(() => setSpinning(false), 500);
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-6">
      <div className="w-full max-w-3xl">
        <div className="flex flex-col items-center text-center">
          <AgentOrb agent={selectedAgent} size="md" showLabel />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            {getGreeting()},{" "}
            <span className="bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">
              {firstName}
            </span>
            !
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            What should we create or learn today? Ask in English, Tanglish, or Tamil.
          </p>
        </div>

        {!questDismissed && (
          <div className="glass-panel mt-5 flex items-center justify-between gap-3 rounded-2xl border border-sky-500/25 px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex min-w-0 items-center gap-2">
              <Compass className="h-3.5 w-3.5 shrink-0 text-sky-500" />
              <span className="truncate">
                New here? Take our quick 3-step tour or drop a PDF anytime to ask questions from it.
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => dispatch(setQuickTourOpen(true))}
                className="rounded-lg bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-500 hover:bg-sky-500/25"
              >
                Quick Tour
              </button>
              <button
                type="button"
                onClick={() => dispatch(dismissQuestStrip())}
                aria-label="Dismiss tip"
                className="rounded p-0.5 text-slate-400 hover:text-sky-500"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {STARTER_CARDS.map((card) => (
            <StarterCard
              key={card.title}
              card={card}
              onSelect={(prompt, agent) => {
                playTick(soundEnabled);
                onPickPrompt?.(prompt, agent);
              }}
            />
          ))}
        </div>

        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={handleSurprise}
            className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/35 bg-sky-500/10 px-4 py-1.5 text-xs font-semibold text-sky-600 transition hover:bg-sky-500/20 dark:text-sky-300"
          >
            <Dices className={`h-3.5 w-3.5 ${spinning ? "animate-spin" : ""}`} />
            <span>Surprise Me with an Idea</span>
            <Sparkles className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
