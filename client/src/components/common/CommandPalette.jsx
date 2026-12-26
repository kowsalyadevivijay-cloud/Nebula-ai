import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Search,
  Plus,
  Sparkles,
  MessageCircle,
  Globe,
  Code2,
  FileText,
  Presentation,
  ImageIcon,
  BookOpen,
  Trophy,
  Volume2,
  VolumeX,
  Sun,
  Moon,
  Keyboard,
  Coins,
  Zap,
  Brain,
  Baby,
  Drama,
  Terminal,
  Flame,
  Activity,
  Sliders,
  Swords,
  Workflow,
  GitFork,
  GitBranch,
  Headphones,
} from "lucide-react";
import {
  setCommandPaletteOpen,
  setSelectedAgent,
  setVibe,
  setAchievementsOpen,
  setShortcutsOpen,
  setActiveArtifact,
  toggleSound,
  toggleTheme,
  setBillingOpen,
  setDocsOpen,
  setSystemStatusOpen,
  setSettingsOpen,
  setWarRoomOpen,
  setFlowsOpen,
  openMindMap,
  setAmbientState,
} from "../../store/slices/uiSlice";
import { setAmbientMode } from "../../utils/ambientAudio";
import { chatApi } from "../../services/api";
import { addConversation } from "../../store/slices/conversationSlice";
import { setMessages } from "../../store/slices/messageSlice";
import { pushToast, recordExplorerAction } from "../../store/slices/uiSlice";
import { DEMO_ARTIFACT_VERSIONS } from "../../utils/artifactBuilder";
import { playTick } from "../../utils/sound";

export default function CommandPalette({ onNewChat }) {
  const dispatch = useDispatch();
  const { commandPaletteOpen, soundEnabled, theme, ambientMode } = useSelector(
    (state) => state.ui
  );
  const activeConversationId = useSelector((state) => state.conversations.activeId);
  const messages = useSelector((state) => state.messages.items);
  const [query, setQuery] = useState("");
  const inputRef = useRef(null);

  const actions = useMemo(
    () => [
      { id: "new-chat", label: "New Chat", group: "Workspace", icon: Plus, run: () => onNewChat?.() },
      { id: "war-room", label: "Open AI War Room", group: "Studio", icon: Swords, run: () => dispatch(setWarRoomOpen(true)) },
      { id: "flows", label: "Open Nebula Flows", group: "Studio", icon: Workflow, run: () => dispatch(setFlowsOpen(true)) },
      {
        id: "mindmap-last",
        label: "Visualize Last Reply as Mind Map",
        group: "Studio",
        icon: GitFork,
        run: () => {
          const last = [...messages].reverse().find((m) => m.role === "assistant");
          if (last?.content) {
            dispatch(openMindMap({ title: last.agentUsed || "Reply Map", text: last.content }));
          }
        },
      },
      {
        id: "fork-latest",
        label: "Fork Latest Message",
        group: "Studio",
        icon: GitBranch,
        run: async () => {
          const last = [...messages].reverse().find((m) => m._id && !String(m._id).startsWith("temp-") && !String(m._id).startsWith("stream-"));
          if (!activeConversationId || !last) return;
          try {
            const { data } = await chatApi.forkConversation(activeConversationId, last._id, "Branch");
            dispatch(addConversation(data.conversation));
            dispatch(setMessages(data.messages || []));
            dispatch(recordExplorerAction({ agent: "branch", bonusXp: 15 }));
            dispatch(pushToast({ type: "success", message: "Created a parallel branch (+15 XP)." }));
          } catch {
            dispatch(pushToast({ type: "error", message: "Could not fork latest message." }));
          }
        },
      },
      {
        id: "ambient-toggle",
        label: ambientMode === "off" ? "Enable Focus Soundscape (Rain)" : "Mute Focus Soundscape",
        group: "Studio",
        icon: Headphones,
        run: () => {
          const next = ambientMode === "off" ? "rain" : "off";
          setAmbientMode(next);
          dispatch(setAmbientState({ mode: next }));
        },
      },
      { id: "demo-sandbox", label: "Open Live Sandbox Preview", group: "Workspace", icon: Code2, run: () => dispatch(setActiveArtifact(DEMO_ARTIFACT_VERSIONS[0])) },
      { id: "achievements", label: "View Achievements & XP", group: "Workspace", icon: Trophy, run: () => dispatch(setAchievementsOpen(true)) },
      { id: "docs", label: "Open Docs Nexus Library", group: "Workspace", icon: BookOpen, run: () => dispatch(setDocsOpen(true)) },
      { id: "billing", label: "Open Billing & Credits", group: "Workspace", icon: Coins, run: () => dispatch(setBillingOpen(true)) },
      { id: "settings", label: "Workspace Settings", group: "Preferences", icon: Sliders, run: () => dispatch(setSettingsOpen(true)) },
      { id: "status", label: "System Status", group: "System", icon: Activity, run: () => dispatch(setSystemStatusOpen(true)) },
      { id: "sound", label: soundEnabled ? "Mute Audio Chimes" : "Enable Audio Chimes", group: "Preferences", icon: soundEnabled ? VolumeX : Volume2, run: () => dispatch(toggleSound()) },
      { id: "theme", label: theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode", group: "Preferences", icon: theme === "dark" ? Sun : Moon, run: () => dispatch(toggleTheme()) },
      { id: "shortcuts", label: "Keyboard Shortcuts (?)", group: "Preferences", icon: Keyboard, run: () => dispatch(setShortcutsOpen(true)) },
      { id: "ag-auto", label: "Agent: Auto Router", group: "Agents", icon: Sparkles, run: () => dispatch(setSelectedAgent("auto")) },
      { id: "ag-chat", label: "Agent: Chat", group: "Agents", icon: MessageCircle, run: () => dispatch(setSelectedAgent("chat")) },
      { id: "ag-search", label: "Agent: Web Search", group: "Agents", icon: Globe, run: () => dispatch(setSelectedAgent("search")) },
      { id: "ag-coding", label: "Agent: Coding", group: "Agents", icon: Code2, run: () => dispatch(setSelectedAgent("coding")) },
      { id: "ag-pdf", label: "Agent: PDF Report", group: "Agents", icon: FileText, run: () => dispatch(setSelectedAgent("pdf")) },
      { id: "ag-ppt", label: "Agent: PPT Deck", group: "Agents", icon: Presentation, run: () => dispatch(setSelectedAgent("ppt")) },
      { id: "ag-vision", label: "Agent: Image Gen", group: "Agents", icon: ImageIcon, run: () => dispatch(setSelectedAgent("vision")) },
      { id: "ag-rag", label: "Agent: Docs / RAG", group: "Agents", icon: BookOpen, run: () => dispatch(setSelectedAgent("rag")) },
      { id: "vb-concise", label: "Vibe: Concise", group: "Vibe Matrix", icon: Zap, run: () => dispatch(setVibe("concise")) },
      { id: "vb-deep", label: "Vibe: Deep Dive", group: "Vibe Matrix", icon: Brain, run: () => dispatch(setVibe("deep")) },
      { id: "vb-eli5", label: "Vibe: ELI5", group: "Vibe Matrix", icon: Baby, run: () => dispatch(setVibe("eli5")) },
      { id: "vb-creative", label: "Vibe: Creative", group: "Vibe Matrix", icon: Drama, run: () => dispatch(setVibe("creative")) },
      { id: "vb-codemaster", label: "Vibe: Code Master", group: "Vibe Matrix", icon: Terminal, run: () => dispatch(setVibe("codemaster")) },
      { id: "vb-roast", label: "Vibe: Roast Mode", group: "Vibe Matrix", icon: Flame, run: () => dispatch(setVibe("roast")) },
    ],
    [dispatch, onNewChat, soundEnabled, theme, ambientMode, messages, activeConversationId]
  );

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandPaletteOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q)
    );
  }, [actions, query]);

  if (!commandPaletteOpen) return null;

  function execute(action) {
    playTick(soundEnabled);
    action.run();
    dispatch(setCommandPaletteOpen(false));
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[14vh] backdrop-blur-sm"
      onClick={() => dispatch(setCommandPaletteOpen(false))}
    >
      <div
        className="glass-strong animate-float-up w-full max-w-lg overflow-hidden rounded-2xl border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--glass-border)] px-4 py-3">
          <Search className="h-4 w-4 text-sky-500" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") dispatch(setCommandPaletteOpen(false));
              if (e.key === "Enter" && filtered[0]) execute(filtered[0]);
            }}
            placeholder="Jump to agent, vibe, achievements, settings..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          <kbd className="rounded-md border border-[var(--glass-border)] px-1.5 py-0.5 text-[10px] text-slate-400">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No matching commands.</p>
          ) : (
            filtered.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => execute(action)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-sky-500/12 hover:text-sky-700 dark:text-slate-200 dark:hover:text-sky-300"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-sky-500" />
                    <span>{action.label}</span>
                  </span>
                  <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                    {action.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
