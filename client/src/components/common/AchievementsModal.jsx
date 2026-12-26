import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  X,
  Trophy,
  MessageCircle,
  Globe,
  Code2,
  FileText,
  ImageIcon,
  BookOpen,
  CheckCircle2,
  Lock,
  Swords,
  Workflow,
  GitBranch,
} from "lucide-react";
import { ACHIEVEMENTS, LEVELS, getLevelInfo } from "../../utils/gamification";
import { setAchievementsOpen, triggerConfetti } from "../../store/slices/uiSlice";

const BADGE_ICONS = {
  first_contact: MessageCircle,
  web_explorer: Globe,
  the_architect: Code2,
  document_sorcerer: FileText,
  visual_alchemist: ImageIcon,
  context_master: BookOpen,
  debate_master: Swords,
  flow_architect: Workflow,
  timeline_traveler: GitBranch,
};

export default function AchievementsModal() {
  const dispatch = useDispatch();
  const { achievementsOpen, explorer } = useSelector((state) => state.ui);
  const levelInfo = getLevelInfo(explorer.xp);

  useEffect(() => {
    if (!achievementsOpen) return;
    function onKeyDown(e) {
      if (e.key === "Escape") dispatch(setAchievementsOpen(false));
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [achievementsOpen, dispatch]);

  if (!achievementsOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
      onClick={() => dispatch(setAchievementsOpen(false))}
    >
      <div
        className="glass-strong animate-float-up relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-amber-500 text-white shadow-lg shadow-blue-500/20">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Explorer Achievements
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Lvl {levelInfo.level} {levelInfo.title} • {explorer.xp} XP total
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => dispatch(setAchievementsOpen(false))}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-[var(--surface-hover)] hover:text-rose-500 dark:text-slate-400"
            aria-label="Close achievements"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 rounded-2xl border border-[var(--glass-border)] bg-white/40 p-4 dark:bg-white/5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Level Progress
            </span>
            <span className="text-sky-600 dark:text-sky-400">
              {levelInfo.xpNeeded > 0
                ? `${levelInfo.xpNeeded} XP to next level`
                : "Max Rank Reached!"}
            </span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 via-violet-400 to-amber-400 transition-all duration-500"
              style={{ width: `${levelInfo.progress}%` }}
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {LEVELS.map((lvl) => {
              const reached = explorer.xp >= lvl.minXp;
              return (
                <span
                  key={lvl.level}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                    reached
                      ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                      : "bg-slate-200/70 text-slate-500 dark:bg-white/5 dark:text-slate-500"
                  }`}
                >
                  L{lvl.level} {lvl.title}
                </span>
              );
            })}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ACHIEVEMENTS.map((badge) => {
            const Icon = BADGE_ICONS[badge.id] || Trophy;
            const unlocked = explorer.unlocked.includes(badge.id);
            const current = Math.min(explorer.counts[badge.metric] || 0, badge.goal);
            const pct = Math.round((current / badge.goal) * 100);

            return (
              <div
                key={badge.id}
                className={`rounded-2xl border p-4 transition ${
                  unlocked
                    ? "border-sky-500/40 bg-sky-500/10"
                    : "border-[var(--glass-border)] bg-white/35 opacity-85 dark:bg-white/5"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${
                      unlocked
                        ? `bg-gradient-to-br ${badge.color} shadow-md`
                        : "bg-slate-400/30 text-slate-500 dark:bg-white/10"
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  {unlocked ? (
                    <CheckCircle2 className="h-4 w-4 text-sky-500" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                  )}
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                  {badge.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {badge.description}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                    <div
                      className={`h-full rounded-full ${
                        unlocked ? "bg-blue-600" : "bg-violet-500/60"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    {current}/{badge.goal}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => dispatch(triggerConfetti())}
            className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-1.5 text-xs font-semibold text-sky-700 transition hover:bg-sky-500/20 dark:text-sky-300"
          >
            Celebrate Progress
          </button>
        </div>
      </div>
    </div>
  );
}
