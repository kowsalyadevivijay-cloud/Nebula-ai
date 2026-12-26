import { useDispatch } from "react-redux";
import { Share2, GitFork, CheckCircle2, AlertTriangle, Swords } from "lucide-react";
import { openMindMap, openShareModal } from "../../store/slices/uiSlice";

export function ConsensusGauge({ score = 0 }) {
  const clamped = Math.min(100, Math.max(0, Math.round(score)));
  const radius = 34;
  const circumference = Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);
  const strokeColor = clamped >= 70 ? "#38bdf8" : clamped >= 45 ? "#f59e0b" : "#f43f5e";

  return (
    <div className="flex flex-col items-center">
      <svg width="96" height="58" viewBox="0 0 96 58" aria-label={`Consensus ${clamped}%`}>
        <path
          d="M 14 48 A 34 34 0 0 1 82 48"
          fill="none"
          stroke="rgba(148,163,184,0.22)"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M 14 48 A 34 34 0 0 1 82 48"
          fill="none"
          stroke={strokeColor}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700"
        />
        <text
          x="48"
          y="46"
          textAnchor="middle"
          fill="currentColor"
          className="tabular-nums text-sm font-bold text-slate-900 dark:text-white"
        >
          {clamped}%
        </text>
      </svg>
      <span className="text-[9px] font-semibold uppercase tracking-widest text-slate-400">
        Consensus
      </span>
    </div>
  );
}

export default function WarRoomCard({ debateData }) {
  const dispatch = useDispatch();
  if (!debateData?.verdict) return null;

  const { verdict, topic } = debateData;

  return (
    <div className="glass-panel max-w-xl overflow-hidden rounded-2xl border border-sky-500/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-sky-500">
            <Swords className="h-3.5 w-3.5" />
            <span>War Room Verdict</span>
          </div>
          <h4 className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
            {verdict.verdictTitle}
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {verdict.recommendation}
          </p>
        </div>
        <ConsensusGauge score={verdict.consensusScore} />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {verdict.strengths?.length > 0 && (
          <div className="rounded-xl border border-sky-500/20 bg-sky-500/8 p-2.5 text-[11px]">
            <p className="mb-1 flex items-center gap-1 font-semibold text-sky-500">
              <CheckCircle2 className="h-3 w-3" /> Strengths
            </p>
            <ul className="list-disc space-y-0.5 pl-3.5 text-slate-600 dark:text-slate-300">
              {verdict.strengths.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        )}
        {verdict.risks?.length > 0 && (
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/8 p-2.5 text-[11px]">
            <p className="mb-1 flex items-center gap-1 font-semibold text-rose-400">
              <AlertTriangle className="h-3 w-3" /> Risks
            </p>
            <ul className="list-disc space-y-0.5 pl-3.5 text-slate-600 dark:text-slate-300">
              {verdict.risks.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() =>
            dispatch(
              openShareModal({
                agent: "debate",
                prompt: topic,
                excerpt: `${verdict.verdictTitle} (${verdict.consensusScore}% consensus): ${verdict.recommendation}`,
                meta: `War Room • ${verdict.consensusScore}% consensus`,
              })
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--glass-border)] px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-sky-500/40 hover:text-sky-500 dark:text-slate-300"
        >
          <Share2 className="h-3 w-3" />
          <span>Share Card</span>
        </button>
        <button
          type="button"
          onClick={() =>
            dispatch(
              openMindMap({
                title: verdict.verdictTitle,
                text: `${topic}\n${verdict.recommendation}\nStrengths: ${(verdict.strengths || []).join("; ")}\nRisks: ${(verdict.risks || []).join("; ")}\nActions: ${(verdict.actionSteps || []).join("; ")}`,
              })
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-[11px] font-medium text-sky-600 hover:bg-sky-500/20 dark:text-sky-300"
        >
          <GitFork className="h-3 w-3" />
          <span>Mind Map</span>
        </button>
      </div>
    </div>
  );
}
