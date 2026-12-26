import { useEffect, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";

const STATUS_MESSAGES = {
  auto: [
    "Thinking this through for you...",
    "Putting together a clear answer...",
    "Polishing the best way to explain this...",
  ],
  chat: [
    "Thinking this through for you...",
    "Writing a helpful reply...",
    "Almost ready...",
  ],
  search: [
    "Checking reliable sources...",
    "Comparing the latest info...",
    "Putting clear links together...",
  ],
  coding: [
    "Planning the cleanest approach...",
    "Writing your code carefully...",
    "Getting your live preview ready...",
  ],
  pdf: [
    "Planning your PDF sections...",
    "Putting your PDF pages together...",
    "Formatting every page neatly...",
    "Wrapping up your download card...",
  ],
  ppt: [
    "Structuring your story...",
    "Sketching your slides...",
    "Adding speaker notes & polish...",
  ],
  vision: [
    "Imagining the details...",
    "Painting your image...",
    "Adding finishing touches...",
  ],
  rag: [
    "Reading through your notes...",
    "Finding the exact matching passages...",
    "Putting a clear cited answer together...",
  ],
};

export default function ThinkingPipeline({ agent = "auto" }) {
  const messages = STATUS_MESSAGES[agent] || STATUS_MESSAGES.auto;
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const timer = setInterval(() => {
      setElapsedMs(performance.now() - start);
    }, 150);
    return () => clearInterval(timer);
  }, [agent]);

  const idx = Math.floor(elapsedMs / 2400) % messages.length;
  const secondsText = (elapsedMs / 1000).toFixed(1);

  return (
    <div className="animate-float-up flex items-start gap-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500/20 to-violet-500/20 text-sky-500 ring-1 ring-sky-500/30">
        <Sparkles className="h-4 w-4 animate-pulse" />
      </div>

      <div className="glass-panel flex items-center gap-3 rounded-2xl rounded-tl-sm border border-sky-500/25 px-4 py-2.5 text-xs shadow-md">
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-sky-500" />
        <span className="font-medium text-slate-700 dark:text-slate-200">
          {messages[idx]}
        </span>
        <span className="tabular-nums rounded-full bg-sky-500/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-500">
          {secondsText}s
        </span>
      </div>
    </div>
  );
}
