import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { X, Sliders, Sun, Moon, Volume2, VolumeX, Trash2 } from "lucide-react";
import {
  setSettingsOpen,
  setTheme,
  setFontScale,
  setCursorGlow,
  setReducedMotion,
  toggleSound,
  setVoiceLang,
  setSelectedAgent,
  setVibe,
  pushToast,
} from "../../store/slices/uiSlice";

const PREF_KEYS = [
  "nebula-theme",
  "nebula-sound",
  "nebula-quest-dismissed",
  "nebula-voice-lang",
  "nebula-font-scale",
  "nebula-cursor-glow",
  "nebula-reduced-motion",
];

export default function SettingsModal() {
  const dispatch = useDispatch();
  const {
    settingsOpen,
    theme,
    fontScale,
    cursorGlow,
    reducedMotion,
    soundEnabled,
    selectedAgent,
    vibe,
    voiceLang,
  } = useSelector((state) => state.ui);

  useEffect(() => {
    if (!settingsOpen) return;
    function onKeyDown(e) {
      if (e.key === "Escape") dispatch(setSettingsOpen(false));
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settingsOpen, dispatch]);

  if (!settingsOpen) return null;

  function handleClearPreferences() {
    for (const key of PREF_KEYS) {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore storage errors.
      }
    }
    dispatch(setTheme("dark"));
    dispatch(setFontScale("standard"));
    dispatch(setCursorGlow(true));
    dispatch(setReducedMotion(false));
    dispatch(setVoiceLang("en-US"));
    dispatch(pushToast({ type: "success", message: "Local UI preferences reset to defaults." }));
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
      onClick={() => dispatch(setSettingsOpen(false))}
    >
      <div
        className="glass-strong animate-float-up relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-3xl border p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--glass-border)] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-500">
              <Sliders className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Workspace Settings
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Preferences stored locally on this browser
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => dispatch(setSettingsOpen(false))}
            aria-label="Close settings"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-[var(--surface-hover)] hover:text-rose-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-xs">
          <section className="space-y-3">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              Appearance
            </p>
            <div className="flex items-center justify-between rounded-xl border border-[var(--glass-border)] bg-white/40 px-3.5 py-2.5 dark:bg-white/[0.03]">
              <span className="font-medium text-slate-700 dark:text-slate-200">Theme</span>
              <div className="flex rounded-lg border border-[var(--glass-border)] p-0.5">
                <button
                  type="button"
                  onClick={() => dispatch(setTheme("dark"))}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                    theme === "dark"
                      ? "bg-sky-500/20 text-sky-400"
                      : "text-slate-500"
                  }`}
                >
                  <Moon className="h-3 w-3" /> Obsidian
                </button>
                <button
                  type="button"
                  onClick={() => dispatch(setTheme("light"))}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                    theme === "light"
                      ? "bg-sky-500/20 text-sky-600"
                      : "text-slate-500"
                  }`}
                >
                  <Sun className="h-3 w-3" /> Daylight
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[var(--glass-border)] bg-white/40 px-3.5 py-2.5 dark:bg-white/[0.03]">
              <span className="font-medium text-slate-700 dark:text-slate-200">Font Scale</span>
              <div className="flex rounded-lg border border-[var(--glass-border)] p-0.5">
                {["compact", "standard", "comfortable"].map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => dispatch(setFontScale(scale))}
                    className={`rounded-md px-2 py-1 capitalize transition ${
                      fontScale === scale
                        ? "bg-sky-500/20 font-semibold text-sky-500"
                        : "text-slate-500"
                    }`}
                  >
                    {scale}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--glass-border)] bg-white/40 px-3.5 py-2.5 dark:bg-white/[0.03]">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                Subtle Cursor Glow (Desktop)
              </span>
              <input
                type="checkbox"
                checked={cursorGlow}
                onChange={(e) => dispatch(setCursorGlow(e.target.checked))}
                className="h-4 w-4 accent-sky-500"
              />
            </label>
          </section>

          <section className="space-y-3">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              Motion &amp; Sound
            </p>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--glass-border)] bg-white/40 px-3.5 py-2.5 dark:bg-white/[0.03]">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                Reduced Animations
              </span>
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => dispatch(setReducedMotion(e.target.checked))}
                className="h-4 w-4 accent-sky-500"
              />
            </label>

            <button
              type="button"
              onClick={() => dispatch(toggleSound())}
              className="flex w-full items-center justify-between rounded-xl border border-[var(--glass-border)] bg-white/40 px-3.5 py-2.5 text-left dark:bg-white/[0.03]"
            >
              <span className="font-medium text-slate-700 dark:text-slate-200">
                Web Audio Synth Chimes
              </span>
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  soundEnabled ? "text-sky-500" : "text-slate-400"
                }`}
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                {soundEnabled ? "On" : "Muted"}
              </span>
            </button>
          </section>

          <section className="space-y-3">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              Defaults
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <label className="block space-y-1">
                <span className="text-[10px] text-slate-500">Active Agent</span>
                <select
                  value={selectedAgent}
                  onChange={(e) => dispatch(setSelectedAgent(e.target.value))}
                  className="w-full rounded-xl border border-[var(--glass-border)] bg-white/60 px-2.5 py-2 text-xs text-slate-800 focus:border-sky-500 focus:outline-none dark:bg-slate-900 dark:text-slate-100"
                >
                  {["auto", "chat", "search", "coding", "pdf", "ppt", "vision", "rag"].map(
                    (a) => (
                      <option key={a} value={a}>
                        {a.toUpperCase()}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] text-slate-500">Default Vibe</span>
                <select
                  value={vibe}
                  onChange={(e) => dispatch(setVibe(e.target.value))}
                  className="w-full rounded-xl border border-[var(--glass-border)] bg-white/60 px-2.5 py-2 text-xs text-slate-800 focus:border-sky-500 focus:outline-none dark:bg-slate-900 dark:text-slate-100"
                >
                  {["concise", "deep", "eli5", "creative", "codemaster", "roast"].map(
                    (v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] text-slate-500">Voice Lang</span>
                <select
                  value={voiceLang}
                  onChange={(e) => dispatch(setVoiceLang(e.target.value))}
                  className="w-full rounded-xl border border-[var(--glass-border)] bg-white/60 px-2.5 py-2 text-xs text-slate-800 focus:border-sky-500 focus:outline-none dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="en-US">EN-US</option>
                  <option value="en-IN">EN-IN</option>
                  <option value="ta-IN">TA-IN</option>
                </select>
              </label>
            </div>
          </section>

          <section className="border-t border-[var(--glass-border)] pt-4">
            <button
              type="button"
              onClick={handleClearPreferences}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 font-semibold text-rose-500 transition hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Reset Local UI Preferences</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
