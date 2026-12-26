import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { X, MessageCircle, Sparkles, Compass, ArrowRight } from "lucide-react";
import { setQuickTourOpen } from "../../store/slices/uiSlice";

const STEPS = [
  {
    icon: MessageCircle,
    title: "Ask naturally in your language",
    body: "Type in English, Tanglish, or Tamil — Nebula AI mirrors your style automatically and breaks hard topics into clear, friendly steps.",
    tip: "Look for the Language chip right beside the message box.",
  },
  {
    icon: Sparkles,
    title: "Pick a superpower tool",
    body: "Use PDF for real multi-page exam notes & reports, PPT for pitch decks, Image for visuals, Coding for live web apps, and Docs to chat with your own files.",
    tip: "Example: “10 page 12th Tamil important public exam questions”",
  },
  {
    icon: Compass,
    title: "Explore Studio & save your favorites",
    body: "Try AI War Room debates, Nebula Flows pipelines, Mind Maps, 3D Flashcards, Focus Soundscapes, and Downloadable Share Cards whenever you want!",
    tip: "Re-open this tour anytime from your profile menu.",
  },
];

export default function QuickTourModal() {
  const dispatch = useDispatch();
  const open = useSelector((state) => state.ui.quickTourOpen);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    function onKey(e) {
      if (e.key === "Escape") finish();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function finish() {
    try {
      localStorage.setItem("nebula-tour-seen", "true");
    } catch {
      // Ignore storage errors.
    }
    dispatch(setQuickTourOpen(false));
  }

  if (!open) return null;

  const current = STEPS[step];
  const Icon = current.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
      onClick={finish}
    >
      <div
        className="glass-strong animate-float-up relative w-full max-w-md rounded-3xl border p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-500">
            Quick Tour • {step + 1} / {STEPS.length}
          </span>
          <button
            type="button"
            onClick={finish}
            aria-label="Skip quick tour"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-rose-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500/25 to-violet-500/25 text-sky-400">
          <Icon className="h-6 w-6" />
        </div>

        <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
          {current.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {current.body}
        </p>
        <p className="mt-3 rounded-xl border border-sky-500/25 bg-sky-500/10 px-3 py-2 text-xs text-sky-700 dark:text-sky-300">
          {current.tip}
        </p>

        <div className="mt-5 flex items-center justify-between gap-3">
          <div className="flex gap-1.5">
            {STEPS.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  idx === step ? "w-6 bg-blue-600" : "w-1.5 bg-slate-500/40"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={finish}
              className="rounded-xl px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-slate-200"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={() => {
                if (step < STEPS.length - 1) setStep((s) => s + 1);
                else finish();
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-blue-600 via-sky-500 to-violet-600 px-4 py-1.5 text-xs font-semibold text-white"
            >
              <span>{step < STEPS.length - 1 ? "Next" : "Let's Go!"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
