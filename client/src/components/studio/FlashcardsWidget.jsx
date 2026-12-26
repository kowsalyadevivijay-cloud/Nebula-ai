import { useState } from "react";
import { Shuffle, CheckCircle2, RotateCcw, Layers } from "lucide-react";

export default function FlashcardsWidget({ cards = [], title = "Study Flashcards" }) {
  const [deck, setDeck] = useState(cards);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [mastered, setMastered] = useState({});

  if (!deck.length) return null;

  const current = deck[index] || deck[0];
  const masteredCount = Object.values(mastered).filter(Boolean).length;
  const pct = Math.round((masteredCount / deck.length) * 100);

  function handleShuffle() {
    const next = [...deck];
    for (let i = next.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    setDeck(next);
    setIndex(0);
    setFlipped(false);
  }

  function advance(isMastered) {
    setMastered((prev) => ({ ...prev, [current.question]: isMastered }));
    setFlipped(false);
    setTimeout(() => {
      setIndex((i) => (i + 1) % deck.length);
    }, 120);
  }

  return (
    <div className="glass-panel max-w-lg rounded-2xl border p-4">
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
          <Layers className="h-4 w-4 text-sky-500" />
          <span className="truncate">{title}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="tabular-nums text-[10px] font-semibold text-sky-500">
            {masteredCount}/{deck.length} mastered
          </span>
          <button
            type="button"
            onClick={handleShuffle}
            aria-label="Shuffle flashcards"
            title="Shuffle"
            className="rounded-lg border border-[var(--glass-border)] p-1 text-slate-400 hover:border-sky-500/40 hover:text-sky-500"
          >
            <Shuffle className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div
        className="mt-3 h-44 cursor-pointer"
        style={{ perspective: "1000px" }}
        onClick={() => setFlipped((f) => !f)}
      >
        <div
          className="relative h-full w-full transition-transform duration-500"
          style={{
            transformStyle: "preserve-3d",
            transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
          }}
        >
          <div
            className="absolute inset-0 flex flex-col justify-between rounded-2xl border border-sky-500/30 bg-gradient-to-br from-slate-950/60 to-slate-950/80 p-4 text-white"
            style={{ backfaceVisibility: "hidden" }}
          >
            <span className="text-[10px] font-semibold uppercase tracking-widest text-sky-400">
              Question • {index + 1}/{deck.length}
            </span>
            <p className="text-sm font-semibold leading-relaxed">{current.question}</p>
            <span className="text-[10px] text-slate-400">Click card to flip →</span>
          </div>

          <div
            className="absolute inset-0 flex flex-col justify-between rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-slate-900 to-sky-950/70 p-4 text-white"
            style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
          >
            <span className="text-[10px] font-semibold uppercase tracking-widest text-cyan-400">
              Answer
            </span>
            <p className="text-xs leading-relaxed text-slate-100">{current.answer}</p>
            {current.tip ? (
              <p className="text-[10px] italic text-sky-300">Tip: {current.tip}</p>
            ) : (
              <span className="text-[10px] text-slate-400">Click to flip back</span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => advance(false)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 py-1.5 text-xs font-semibold text-amber-500 transition hover:bg-amber-500/20"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Review Again</span>
        </button>
        <button
          type="button"
          onClick={() => advance(true)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-400"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Got It</span>
        </button>
      </div>
    </div>
  );
}
