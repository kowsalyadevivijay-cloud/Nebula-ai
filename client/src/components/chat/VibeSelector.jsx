import { useDispatch, useSelector } from "react-redux";
import { HeartHandshake, Zap, Brain, Baby, Drama, Terminal, Flame } from "lucide-react";
import { setVibe } from "../../store/slices/uiSlice";
import { playTick } from "../../utils/sound";

export const VIBES = [
  {
    id: "friendly",
    label: "Warm & Friendly",
    icon: HeartHandshake,
    modifier: "Be warm, patient, encouraging, and beginner-friendly with clear steps.",
  },
  {
    id: "concise",
    label: "Concise",
    icon: Zap,
    modifier: "Respond directly with crisp bullet points and zero fluff.",
  },
  {
    id: "deep",
    label: "Deep Dive",
    icon: Brain,
    modifier: "Provide a comprehensive, structured deep-dive analysis with trade-offs.",
  },
  {
    id: "eli5",
    label: "ELI5",
    icon: Baby,
    modifier: "Explain simply with friendly analogies and clear step-by-step reasoning.",
  },
  {
    id: "creative",
    label: "Creative",
    icon: Drama,
    modifier: "Write in an imaginative, vivid, narrative-rich style.",
  },
  {
    id: "codemaster",
    label: "Code Master",
    icon: Terminal,
    modifier: "Prioritize production-grade syntax, architecture notes, and runnable code.",
  },
  {
    id: "roast",
    label: "Roast Mode",
    icon: Flame,
    modifier: "Give a witty, sharp, brutally honest yet constructive critique.",
  },
];

export function getVibeModifier(vibeId) {
  return VIBES.find((v) => v.id === vibeId)?.modifier || "";
}

export default function VibeSelector() {
  const dispatch = useDispatch();
  const { vibe, soundEnabled } = useSelector((state) => state.ui);

  return (
    <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
      <span className="shrink-0 pr-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
        Vibe
      </span>
      {VIBES.map((item) => {
        const Icon = item.icon;
        const active = vibe === item.id;
        return (
          <button
            key={item.id}
            type="button"
            title={item.modifier}
            onClick={() => {
              playTick(soundEnabled);
              dispatch(setVibe(item.id));
            }}
            className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium transition ${
              active
                ? "border-violet-500/50 bg-violet-500/15 text-violet-700 dark:text-violet-300"
                : "border-transparent text-slate-500 hover:bg-[var(--surface-hover)] hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            <Icon className="h-3 w-3" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
