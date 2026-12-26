import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  X,
  Workflow,
  Play,
  Square,
  CheckCircle2,
  Loader2,
  ChevronDown,
  ChevronUp,
  Code2,
  GitFork,
  Presentation,
  AlertCircle,
} from "lucide-react";
import {
  setFlowsOpen,
  setActiveArtifact,
  openMindMap,
  setSelectedAgent,
  pushToast,
  recordExplorerAction,
} from "../../store/slices/uiSlice";
import { updateCredits } from "../../store/slices/userSlice";
import { addMessage } from "../../store/slices/messageSlice";
import FlashcardsWidget from "./FlashcardsWidget";

const API_BASE = (import.meta.env.VITE_SERVER_URL || "http://localhost:8000").replace(
  /\/+$/,
  ""
);

const FLOWS = [
  {
    id: "startup",
    title: "Startup Launch Kit",
    credits: 4,
    steps: [
      { id: "market", label: "Market Angle", optional: false },
      { id: "plan", label: "30-Day Plan", optional: true },
      { id: "pitch", label: "5-Slide Outline", optional: true },
    ],
  },
  {
    id: "blueprint",
    title: "Full-Stack Blueprint",
    credits: 4,
    steps: [
      { id: "spec", label: "System Spec", optional: false },
      { id: "ui", label: "UI Prototype", optional: true },
      { id: "audit", label: "Security Audit", optional: true },
    ],
  },
  {
    id: "study",
    title: "Deep Study Pack",
    credits: 3,
    steps: [
      { id: "brief", label: "Concept Brief", optional: false },
      { id: "flashcards", label: "Flashcards", optional: true },
      { id: "mindmap", label: "Mind Map Tree", optional: true },
    ],
  },
];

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

export default function FlowsModal({ onStagePrompt }) {
  const dispatch = useDispatch();
  const open = useSelector((state) => state.ui.flowsOpen);
  const activeId = useSelector((state) => state.conversations.activeId);

  const [flowId, setFlowId] = useState("startup");
  const [goal, setGoal] = useState("");
  const [enabled, setEnabled] = useState({
    plan: true,
    pitch: true,
    ui: true,
    audit: true,
    flashcards: true,
    mindmap: true,
  });
  const [running, setRunning] = useState(false);
  const [stepStates, setStepStates] = useState({});
  const [outputs, setOutputs] = useState({});
  const [expanded, setExpanded] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const abortRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e) {
      if (e.key === "Escape") dispatch(setFlowsOpen(false));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dispatch]);

  useEffect(() => () => abortRef.current?.abort(), []);

  if (!open) return null;

  const currentFlow = FLOWS.find((f) => f.id === flowId) || FLOWS[0];

  function handleStop() {
    abortRef.current?.abort();
    abortRef.current = null;
    setRunning(false);
  }

  async function handleRun(e) {
    e.preventDefault();
    const clean = goal.trim();
    if (!clean) return;

    setError("");
    setStepStates({});
    setOutputs({});
    setResult(null);
    setRunning(true);

    const enabledSteps = currentFlow.steps
      .filter((s) => !s.optional || enabled[s.id])
      .map((s) => s.id);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const resp = await fetch(`${API_BASE}/api/agent/flow`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          flowId,
          goal: clean,
          enabledSteps,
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

          if (event === "step_start") {
            setStepStates((p) => ({ ...p, [data.stepId]: "running" }));
          } else if (event === "step_token") {
            setOutputs((p) => ({ ...p, [data.stepId]: (p[data.stepId] || "") + data.text }));
          } else if (event === "step_done") {
            setStepStates((p) => ({ ...p, [data.stepId]: "done" }));
          } else if (event === "done") {
            setResult(data);
            if (typeof data.credits === "number") {
              dispatch(
                updateCredits({ credits: data.credits, delta: -(data.creditsUsed || 0) })
              );
            }
            if (data.message) {
              dispatch(addMessage(data.message));
            }
            dispatch(recordExplorerAction({ agent: "flow", bonusXp: 30 }));
            dispatch(pushToast({ type: "success", message: `${currentFlow.title} completed (+30 XP)!` }));
          } else if (event === "error") {
            throw new Error(data.error || "Flow failed.");
          }
        }
      }
    } catch (err) {
      if (err?.name !== "AbortError") {
        setError(err?.message || "Flow execution failed.");
      }
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-md sm:p-5"
      onClick={() => dispatch(setFlowsOpen(false))}
    >
      <div
        className="glass-strong animate-float-up relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 border-b border-[var(--glass-border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
              <Workflow className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Nebula Flows
              </h2>
              <p className="text-[11px] text-slate-500">
                One-click sequential relay pipelines with real-time SVG graph
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              handleStop();
              dispatch(setFlowsOpen(false));
            }}
            aria-label="Close Flows"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-[var(--surface-hover)] hover:text-rose-500"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {FLOWS.map((f) => (
              <button
                key={f.id}
                type="button"
                disabled={running}
                onClick={() => {
                  setFlowId(f.id);
                  setStepStates({});
                  setOutputs({});
                  setResult(null);
                }}
                className={`rounded-2xl border p-3 text-left transition ${
                  flowId === f.id
                    ? "border-sky-500/50 bg-sky-500/12"
                    : "border-[var(--glass-border)] bg-white/40 dark:bg-white/[0.03]"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
                  <span>{f.title}</span>
                  <span className="tabular-nums text-[10px] text-sky-500">
                    {f.credits} cr
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-slate-500">
                  {f.steps.map((s) => s.label).join(" → ")}
                </p>
              </button>
            ))}
          </div>

          <form onSubmit={handleRun} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={goal}
              disabled={running}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Enter your goal (e.g., AI habit tracker for college students)"
              className="min-w-[220px] flex-1 rounded-2xl border border-[var(--glass-border)] bg-white/60 px-4 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:bg-white/[0.04] dark:text-white"
            />
            {running ? (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!goal.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 via-sky-500 to-violet-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Run Flow</span>
              </button>
            )}
          </form>

          <div className="overflow-x-auto rounded-2xl border border-[var(--glass-border)] bg-black/20 p-4">
            <svg viewBox="0 0 660 88" className="mx-auto h-20 w-full min-w-[500px]">
              {[0, 1].map((idx) => {
                const sId = currentFlow.steps[idx]?.id;
                const lit = stepStates[sId] === "done";
                const x1 = 190 + idx * 230;
                const x2 = x1 + 40;
                return (
                  <path
                    key={idx}
                    d={`M ${x1} 44 C ${x1 + 20} 44, ${x2 - 20} 44, ${x2} 44`}
                    fill="none"
                    stroke={lit ? "#38bdf8" : "rgba(148,163,184,0.3)"}
                    strokeWidth={lit ? "3" : "2"}
                    strokeDasharray={lit ? "none" : "5 4"}
                  />
                );
              })}
              {currentFlow.steps.map((step, idx) => {
                const st = stepStates[step.id];
                const isOn = !step.optional || enabled[step.id];
                const x = 10 + idx * 230;
                const stroke =
                  st === "done"
                    ? "#38bdf8"
                    : st === "running"
                      ? "#06b6d4"
                      : "rgba(148,163,184,0.35)";
                return (
                  <g
                    key={step.id}
                    opacity={isOn ? 1 : 0.4}
                    className={step.optional && !running ? "cursor-pointer" : ""}
                    onClick={() => {
                      if (step.optional && !running) {
                        setEnabled((p) => ({ ...p, [step.id]: !p[step.id] }));
                      }
                    }}
                  >
                    <rect
                      x={x}
                      y={16}
                      width={180}
                      height={56}
                      rx={14}
                      fill="rgba(15,22,20,0.9)"
                      stroke={stroke}
                      strokeWidth="2"
                    />
                    <text
                      x={x + 90}
                      y={42}
                      textAnchor="middle"
                      fill="#f1f5f9"
                      fontSize="12"
                      fontWeight="600"
                    >
                      {idx + 1}. {step.label}
                    </text>
                    <text
                      x={x + 90}
                      y={59}
                      textAnchor="middle"
                      fill={st === "done" ? "#38bdf8" : st === "running" ? "#a78bfa" : "#9ba8cf"}
                      fontSize="10"
                    >
                      {!isOn
                        ? "Skipped (click)"
                        : st === "done"
                          ? "Completed"
                          : st === "running"
                            ? "Running..."
                            : step.optional
                              ? "Optional (click)"
                              : "Required"}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-2">
            {currentFlow.steps
              .filter((s) => outputs[s.id] || stepStates[s.id])
              .map((step) => {
                const isOpen = Boolean(expanded[step.id]);
                const st = stepStates[step.id];
                return (
                  <div
                    key={step.id}
                    className="rounded-xl border border-[var(--glass-border)] bg-white/40 dark:bg-white/[0.03]"
                  >
                    <button
                      type="button"
                      onClick={() => setExpanded((p) => ({ ...p, [step.id]: !p[step.id] }))}
                      className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-semibold"
                    >
                      <span className="flex items-center gap-2">
                        {st === "done" ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-sky-500" />
                        ) : (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                        )}
                        {step.label}
                      </span>
                      {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                    {(isOpen || st === "running") && outputs[step.id] && (
                      <pre className="max-h-52 overflow-auto border-t border-[var(--glass-border)] p-3 font-mono text-[11px] whitespace-pre-wrap text-slate-700 dark:text-slate-200">
                        {outputs[step.id]}
                      </pre>
                    )}
                  </div>
                );
              })}
          </div>

          {result?.flashcards?.length > 0 && (
            <FlashcardsWidget cards={result.flashcards} title={goal} />
          )}

          {result && (
            <div className="flex flex-wrap gap-2 pt-1">
              {result.prototypeHtml && (
                <button
                  type="button"
                  onClick={() => {
                    dispatch(
                      setActiveArtifact({
                        id: `flow-ui-${Date.now()}`,
                        type: "code",
                        title: goal.slice(0, 32),
                        files: [{ name: "index.html", language: "html", content: result.prototypeHtml }],
                      })
                    );
                    dispatch(setFlowsOpen(false));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-500/20 px-3 py-1.5 text-xs font-semibold text-violet-300"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  Open UI Prototype in Workbench
                </button>
              )}
              {result.mindMapData && (
                <button
                  type="button"
                  onClick={() => {
                    dispatch(setFlowsOpen(false));
                    dispatch(openMindMap({ preloaded: result.mindMapData, title: goal }));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/20 px-3 py-1.5 text-xs font-semibold text-sky-300"
                >
                  <GitFork className="h-3.5 w-3.5" />
                  Open Mind Map
                </button>
              )}
              {flowId === "startup" && (
                <button
                  type="button"
                  onClick={() => {
                    onStagePrompt?.(`Create a 5-slide pitch deck for: ${goal}`, "ppt");
                    dispatch(setSelectedAgent("ppt"));
                    dispatch(setFlowsOpen(false));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500/20 px-3 py-1.5 text-xs font-semibold text-orange-300"
                >
                  <Presentation className="h-3.5 w-3.5" />
                  Send Outline to Slide Studio
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
