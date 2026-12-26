import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { X, Keyboard } from "lucide-react";
import { setShortcutsOpen } from "../../store/slices/uiSlice";

const SHORTCUTS = [
  { keys: ["Ctrl", "K"], description: "Open Command Palette" },
  { keys: ["Ctrl", "Shift", "O"], description: "Start a new chat" },
  { keys: ["?"], description: "Toggle Keyboard Shortcuts guide" },
  { keys: ["Enter"], description: "Send message" },
  { keys: ["Shift", "Enter"], description: "Insert new line in composer" },
  { keys: ["Esc"], description: "Close active modal, palette, or lightbox" },
];

export default function ShortcutsModal() {
  const dispatch = useDispatch();
  const open = useSelector((state) => state.ui.shortcutsOpen);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === "Escape") dispatch(setShortcutsOpen(false));
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, dispatch]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
      onClick={() => dispatch(setShortcutsOpen(false))}
    >
      <div
        className="glass-strong animate-float-up w-full max-w-md rounded-3xl border p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-500">
              <Keyboard className="h-4.5 w-4.5" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={() => dispatch(setShortcutsOpen(false))}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-[var(--surface-hover)] hover:text-rose-500"
            aria-label="Close shortcuts"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 divide-y divide-[var(--glass-border)]">
          {SHORTCUTS.map((item) => (
            <div
              key={item.description}
              className="flex items-center justify-between gap-4 py-3 text-sm"
            >
              <span className="text-slate-600 dark:text-slate-300">
                {item.description}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                {item.keys.map((key) => (
                  <kbd
                    key={key}
                    className="rounded-md border border-[var(--glass-border)] bg-white/70 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200"
                  >
                    {key}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
