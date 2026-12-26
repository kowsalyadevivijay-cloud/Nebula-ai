import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Menu,
  Code2,
  Search,
  Sliders,
  Coins,
  Swords,
  Workflow,
  Headphones,
  GitBranch,
  ChevronDown,
  Sparkles,
} from "lucide-react";
import {
  setSidebarOpen,
  setCommandPaletteOpen,
  setSettingsOpen,
  setSystemStatusOpen,
  setBillingOpen,
  setActiveArtifact,
  setArtifactOpen,
  setWarRoomOpen,
  setFlowsOpen,
  setAmbientState,
} from "../../store/slices/uiSlice";
import { setActiveConversation } from "../../store/slices/conversationSlice";
import { DEMO_ARTIFACT_VERSIONS } from "../../utils/artifactBuilder";
import { playTick } from "../../utils/sound";
import { setAmbientMode, setAmbientVolume } from "../../utils/ambientAudio";
import NebulaLogo from "../NebulaLogo";

export default function Navbar({ onSelectConversation }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.user);
  const { items: conversations, activeId } = useSelector((state) => state.conversations);
  const {
    soundEnabled,
    activeArtifact,
    artifactOpen,
    selectedAgent,
    serverStatus,
    ambientMode,
    ambientVolume,
    branches,
  } = useSelector((state) => state.ui);
  const [studioOpen, setStudioOpen] = useState(false);

  const activeConversation = conversations.find((item) => item._id === activeId);
  const title = activeConversation?.title || "New Chat";
  const credits = user?.credits ?? 0;
  const lowCredits = credits <= 15;

  const statusDotClass =
    serverStatus === "online"
      ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]"
      : serverStatus === "offline"
        ? "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]"
        : "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)]";

  const statusTitle =
    serverStatus === "online"
      ? "Backend online — view System Status"
      : serverStatus === "offline"
        ? "Backend offline / unreachable — click for details"
        : serverStatus === "degraded"
          ? "Backend degraded or slow — click for details"
          : "Checking backend status...";

  function handleArtifactsClick() {
    playTick(soundEnabled);
    if (activeArtifact) {
      dispatch(setArtifactOpen(!artifactOpen));
    } else {
      dispatch(setActiveArtifact(DEMO_ARTIFACT_VERSIONS[0]));
    }
  }

  function handleAmbientChange(mode) {
    setAmbientMode(mode);
    dispatch(setAmbientState({ mode }));
  }

  return (
    <header className="glass-panel sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={() => dispatch(setSidebarOpen(true))}
          aria-label="Open navigation menu"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-600 transition hover:bg-[var(--surface-hover)] lg:hidden dark:text-slate-300"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>

        <div className="flex min-w-0 items-center gap-1.5 text-xs sm:text-sm">
          <NebulaLogo
            size={28}
            showText={false}
            className="hidden shrink-0 rounded-[6px] shadow-sm shadow-violet-950/20 md:block"
          />
          <span className="hidden shrink-0 text-slate-400 md:inline">Nebula AI</span>
          <span className="hidden shrink-0 text-slate-600 md:inline">/</span>
          <h2
            key={title}
            className="animate-title-fade truncate font-semibold text-slate-900 dark:text-white"
          >
            {title}
          </h2>
        </div>

        <span className="hidden shrink-0 rounded-full border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-600 sm:inline-flex dark:text-sky-400">
          {selectedAgent}
        </span>

        {branches.length > 1 && (
          <div className="hidden shrink-0 items-center gap-1 rounded-full border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[10px] text-violet-300 md:flex">
            <GitBranch className="h-3 w-3" />
            <select
              value={activeId || ""}
              aria-label="Switch conversation branch"
              onChange={(e) => {
                const nextId = e.target.value;
                dispatch(setActiveConversation(nextId));
                onSelectConversation?.(nextId);
              }}
              className="bg-transparent text-[10px] font-semibold focus:outline-none"
            >
              {branches.map((b, idx) => (
                <option key={b._id} value={b._id} className="bg-slate-900 text-white">
                  {b.branchLabel || (idx === 0 ? "Main" : `Branch ${idx}`)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="relative flex shrink-0 items-center gap-1.5">
        <div className="relative">
          <button
            type="button"
            onClick={() => setStudioOpen((o) => !o)}
            aria-label="Open Studio menu"
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
              studioOpen || ambientMode !== "off"
                ? "border-sky-500/50 bg-sky-500/15 text-sky-600 dark:text-sky-300"
                : "border-[var(--glass-border)] text-slate-600 hover:border-sky-500/40 dark:text-slate-300"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Studio</span>
            <ChevronDown className="h-3 w-3" />
          </button>

          {studioOpen && (
            <div className="glass-strong animate-float-up absolute top-11 right-0 z-40 w-64 space-y-2 rounded-2xl border p-2.5 text-xs shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  setStudioOpen(false);
                  dispatch(setWarRoomOpen(true));
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-slate-800 hover:bg-sky-500/12 dark:text-slate-100"
              >
                <Swords className="h-4 w-4 text-sky-500" />
                <div>
                  <p className="font-semibold">AI War Room</p>
                  <p className="text-[10px] text-slate-400">3-agent debate + verdict</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStudioOpen(false);
                  dispatch(setFlowsOpen(true));
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-slate-800 hover:bg-sky-500/12 dark:text-slate-100"
              >
                <Workflow className="h-4 w-4 text-cyan-400" />
                <div>
                  <p className="font-semibold">Nebula Flows</p>
                  <p className="text-[10px] text-slate-400">Sequential relay pipelines</p>
                </div>
              </button>

              <div className="border-t border-[var(--glass-border)] pt-2">
                <p className="mb-1.5 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <Headphones className="h-3 w-3" /> Focus Soundscape
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: "off", label: "Off" },
                    { id: "rain", label: "Rain" },
                    { id: "drone", label: "Drone" },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleAmbientChange(item.id)}
                      className={`rounded-lg py-1 text-[11px] font-medium ${
                        ambientMode === item.id
                          ? "bg-sky-500/20 text-sky-400"
                          : "bg-white/5 text-slate-400 hover:text-white"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                {ambientMode !== "off" && (
                  <input
                    type="range"
                    min="0.02"
                    max="0.7"
                    step="0.02"
                    value={ambientVolume}
                    aria-label="Ambient volume"
                    onChange={(e) => {
                      const vol = Number(e.target.value);
                      setAmbientVolume(vol);
                      dispatch(setAmbientState({ volume: vol }));
                    }}
                    className="mt-2 w-full accent-sky-500"
                  />
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => dispatch(setBillingOpen(true))}
          aria-label="Credits balance"
          title="Credits let you generate PDFs, slides, images & deep tasks — basic chat stays light!"
          className={`tabular-nums inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
            lowCredits
              ? "border-rose-500/40 bg-rose-500/12 text-rose-500"
              : "border-sky-500/25 bg-sky-500/10 text-sky-600 hover:border-sky-500/45 dark:text-sky-400"
          }`}
        >
          <Coins className="h-3 w-3" />
          <span>{lowCredits ? `${credits} • Upgrade` : credits}</span>
        </button>

        <button
          type="button"
          onClick={() => dispatch(setSystemStatusOpen(true))}
          aria-label="System health status"
          title={statusTitle}
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--glass-border)] transition hover:border-sky-500/40"
        >
          <span className={`h-2 w-2 rounded-full transition-colors ${statusDotClass}`} />
        </button>

        <button
          type="button"
          onClick={() => dispatch(setCommandPaletteOpen(true))}
          aria-label="Open command palette"
          title="Commands (Ctrl+K)"
          className="hidden items-center gap-1.5 rounded-xl border border-[var(--glass-border)] bg-white/40 px-2.5 py-1.5 text-xs text-slate-500 transition hover:border-sky-500/40 hover:text-sky-500 md:flex dark:bg-white/[0.03] dark:text-slate-400"
        >
          <Search className="h-3 w-3" />
          <kbd className="font-mono text-[10px]">Ctrl+K</kbd>
        </button>

        <button
          type="button"
          onClick={() => dispatch(setSettingsOpen(true))}
          aria-label="Workspace settings"
          title="Settings"
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--glass-border)] text-slate-500 transition hover:border-sky-500/40 hover:text-sky-500 dark:text-slate-400"
        >
          <Sliders className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={handleArtifactsClick}
          aria-label="Toggle artifact workbench"
          className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
            artifactOpen
              ? "border-sky-500/50 bg-sky-500/15 text-sky-700 dark:text-sky-300"
              : "border-[var(--glass-border)] text-slate-600 hover:border-sky-500/40 hover:text-sky-600 dark:text-slate-300 dark:hover:text-sky-400"
          }`}
        >
          <Code2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Artifacts</span>
        </button>
      </div>
    </header>
  );
}
