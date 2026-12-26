import { useDispatch, useSelector } from "react-redux";
import { Trophy } from "lucide-react";
import { ACHIEVEMENTS, getLevelInfo } from "../../utils/gamification";
import { setAchievementsOpen } from "../../store/slices/uiSlice";

export default function ExplorerStats({ compact = false }) {
  const dispatch = useDispatch();
  const explorer = useSelector((state) => state.ui.explorer);
  const info = getLevelInfo(explorer.xp);
  const unlockedCount = explorer.unlocked.length;

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => dispatch(setAchievementsOpen(true))}
        title={`Lvl ${info.level} ${info.title} • ${explorer.xp} XP`}
        className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-500 transition hover:border-amber-400/60"
      >
        <Trophy className="h-4 w-4" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => dispatch(setAchievementsOpen(true))}
      className="w-full rounded-xl border border-[var(--glass-border)] bg-white/45 p-2.5 text-left transition hover:border-sky-500/40 dark:bg-white/5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500/20 to-amber-500/20 text-amber-500">
            <Trophy className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
              Lvl {info.level} {info.title}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {explorer.xp} XP • {unlockedCount}/{ACHIEVEMENTS.length} badges
            </p>
          </div>
        </div>
        <span className="shrink-0 text-[10px] font-semibold text-sky-600 dark:text-sky-400">
          {info.progress}%
        </span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-blue-500 via-violet-400 to-amber-400 transition-all duration-500"
          style={{ width: `${info.progress}%` }}
        />
      </div>
    </button>
  );
}
