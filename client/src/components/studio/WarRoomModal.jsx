import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { X, Swords, Play, Square, Loader2, AlertCircle } from "lucide-react";
import {
  setWarRoomOpen,
  pushToast,
  recordExplorerAction,
} from "../../store/slices/uiSlice";
import { updateCredits } from "../../store/slices/userSlice";
import { addMessage } from "../../store/slices/messageSlice";
import WarRoomCard from "./WarRoomCard";

const API_BASE = (import.meta.env.VITE_SERVER_URL || "http://localhost:8000").replace(
  /\/+$/,
  ""
);

const PRESET_LIST = [
  { id: "founder", label: "Founder Trio", desc: "Architect • Skeptic • Growth Lead" },
  { id: "code", label: "Code Council", desc: "Speed Hawk • Security Guard • DX Minimalist" },
  { id: "strategy", label: "Strategy Board", desc: "Visionary • Pragmatist • Devil's Advocate" },
];

const ACCENT_RING = {
  emerald: "border-sky-500/40 bg-sky-500/8",
  cyan: "border-cyan-500/40 bg-cyan-500/8",
  crimson: "border-rose-500/40 bg-rose-500/8",
};

function parseSse(block) {
  let event = "message";
  let dataStr = "";
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) dataStr += line.slice(5).trim();
  }
  if (!dataStr) return null;
  try {
    return { event, data: JSON.parse(dataStr) };
  } catch {
    return null;
  }
}

export default function WarRoomModal() {
  const dispatch = useDispatch();
  const open = useSelector((state) => state.ui.warRoomOpen);
  const activeId = useSelector((state) => state.conversations.activeId);

  const [topic, setTopic] = useState("");
  const [preset, setPreset] = useState("founder");
  const [rounds, setRounds] = useState(1);
  const [running, setRunning] = useState(false);
  const [turns, setTurns] = useState([]);
  const [activeTurnId, setActiveTurnId] = useState("");
  const [debateResult, setDebateResult] = useState(null);
  const [error, setError] = useState("");
  const abortRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e) {
      if (e.key === "Escape") dispatch(setWarRoomOpen(false));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dispatch]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  if (!open) return null;

  function handleStop() {
    abortRef.current?.abort();
    abortRef.current = null;
    setRunning(false);
    setActiveTurnId("");
  }

  async function handleStart(e) {
    e.preventDefault();
    const clean = topic.trim();
    if (!clean) return;

    setError("");
    setTurns([]);
    setDebateResult(null);
    setRunning(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const resp = await fetch(`${API_BASE}/api/agent/debate`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          topic: clean,
          preset,
          rounds,
          conversationId: activeId || undefined,
        }),
      });

      if (!resp.ok) {
        const errJson = await resp.json().catch(() => ({}));
        throw new Error(errJson.message || errJson.error || `HTTP ${resp.status}`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() || "";

        for (const block of parts) {
          const parsed = parseSse(block);
          if (!parsed) continue;
          const { event, data } = parsed;

          if (event === "turn_start") {
            setActiveTurnId(data.turnId);
            setTurns((prev) => [
              ...prev,
              {
                turnId: data.turnId,
                round: data.round,
                persona: data.persona,
                text: "",
              },
            ]);
          } else if (event === "token") {
            setTurns((prev) =>
              prev.map((t) =>
                t.turnId === data.turnId ? { ...t, text: t.text + data.text } : t
              )
            );
          } else if (event === "turn_end") {
            setActiveTurnId("");
          } else if (event === "done") {
            setDebateResult(data.debateData);
            if (typeof data.credits === "number") {
              dispatch(
                updateCredits({ credits: data.credits, delta: -(data.creditsUsed || 0) })
              );
            }
            if (data.message) {
              dispatch(addMessage(data.message));
            }
            dispatch(recordExplorerAction({ agent: "debate", bonusXp: 25 }));
            dispatch(pushToast({ type: "success", message: "War Room verdict ready (+25 XP)." }));
          } else if (event === "error") {
            throw new Error(data.error || "Debate failed.");
          }
        }
      }
    } catch (err) {
      if (err?.name !== "AbortError") {
        setError(err?.message || "Could not complete debate.");
      }
    } finally {
      setRunning(false);
      setActiveTurnId("");
      abortRef.current = null;
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-md sm:p-5"
      onClick={() => dispatch(setWarRoomOpen(false))}
    >
      <div
        className="glass-strong animate-float-up relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 border-b border-[var(--glass-border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-500">
              <Swords className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                AI War Room
              </h2>
              <p className="text-[11px] text-slate-500">
                Sequential 3-agent debate arena + Judge consensus gauge (3 cr)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              handleStop();
              dispatch(setWarRoomOpen(false));
            }}
            aria-label="Close War Room"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-[var(--surface-hover)] hover:text-rose-500"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <form onSubmit={handleStart} className="space-y-3">
            <input
              type="text"
              value={topic}
              disabled={running}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Should we launch our SaaS with a free tier or paid trial?"
              className="w-full rounded-2xl border border-[var(--glass-border)] bg-white/60 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:bg-white/[0.04] dark:text-white"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {PRESET_LIST.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={running}
                    title={p.desc}
                    onClick={() => setPreset(p.id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      preset === p.id
                        ? "border-sky-500/50 bg-sky-500/15 text-sky-600 dark:text-sky-300"
                        : "border-[var(--glass-border)] text-slate-500 hover:text-slate-800 dark:text-slate-400"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={rounds}
                  disabled={running}
                  onChange={(e) => setRounds(Number(e.target.value))}
                  aria-label="Debate rounds"
                  className="rounded-xl border border-[var(--glass-border)] bg-white/60 px-2.5 py-1.5 text-xs text-slate-800 dark:bg-slate-900 dark:text-white"
                >
                  <option value={1}>1 Round</option>
                  <option value={2}>2 Rounds</option>
                </select>

                {running ? (
                  <button
                    type="button"
                    onClick={handleStop}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-1.5 text-xs font-semibold text-white"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!topic.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 via-sky-500 to-violet-600 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Start Debate</span>
                  </button>
                )}
              </div>
            </div>
          </form>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {turns.length > 0 && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {turns.map((turn) => {
                const isSpeaking = activeTurnId === turn.turnId;
                const accent = ACCENT_RING[turn.persona?.accent] || ACCENT_RING.emerald;
                return (
                  <div
                    key={turn.turnId}
                    className={`rounded-2xl border p-3.5 text-xs transition ${accent} ${
                      isSpeaking ? "ring-2 ring-sky-500/50" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {turn.persona?.name}
                      </span>
                      <span className="text-[10px] text-slate-400">R{turn.round}</span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {turn.persona?.role}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-200">
                      {turn.text || (isSpeaking ? "..." : "")}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {running && !activeTurnId && !debateResult && (
            <div className="flex items-center justify-center gap-2 py-4 text-xs text-sky-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Judge synthesizing consensus verdict...</span>
            </div>
          )}

          {debateResult && (
            <div className="flex justify-center pt-2">
              <WarRoomCard debateData={debateResult} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
