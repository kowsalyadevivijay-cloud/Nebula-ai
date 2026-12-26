import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { X, Activity, RefreshCw } from "lucide-react";
import { healthApi } from "../../services/api";
import { setSystemStatusOpen } from "../../store/slices/uiSlice";

const SERVICE_LABELS = {
  mongo: "MongoDB Atlas",
  redis: "Upstash Redis",
  firebase: "Firebase Admin",
  groq: "Groq LLM",
  gemini: "Google Gemini",
  tavily: "Tavily Search",
  cloudflare: "Cloudflare Flux-2",
  cloudinary: "Cloudinary Storage",
  razorpay: "Razorpay Test Mode",
};

export default function SystemStatusModal() {
  const dispatch = useDispatch();
  const open = useSelector((state) => state.ui.systemStatusOpen);
  const [configured, setConfigured] = useState(null);
  const [loading, setLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      const { data } = await healthApi.check();
      setConfigured(data.configured || {});
    } catch {
      setConfigured({});
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    refresh();
    function onKeyDown(e) {
      if (e.key === "Escape") dispatch(setSystemStatusOpen(false));
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, dispatch]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
      onClick={() => dispatch(setSystemStatusOpen(false))}
    >
      <div
        className="glass-strong animate-float-up w-full max-w-md rounded-3xl border p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-500">
              <Activity className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                System Status
              </h2>
              <p className="text-[11px] text-slate-500">Live integration booleans only</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={refresh}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-[var(--surface-hover)] hover:text-sky-500"
              title="Refresh"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => dispatch(setSystemStatusOpen(false))}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-[var(--surface-hover)] hover:text-rose-500"
              aria-label="Close system status"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2">
          {Object.entries(SERVICE_LABELS).map(([key, label]) => {
            const ok = Boolean(configured?.[key]);
            return (
              <div
                key={key}
                className="flex items-center justify-between rounded-xl border border-[var(--glass-border)] bg-white/40 px-3.5 py-2 text-xs dark:bg-white/5"
              >
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {label}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 font-semibold ${
                    ok ? "text-emerald-500" : "text-amber-500"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      ok ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                  />
                  {ok ? "Configured" : "Not set"}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
