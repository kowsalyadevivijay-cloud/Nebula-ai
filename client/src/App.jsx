import { useEffect, useCallback, useState, lazy, Suspense } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Loader2, Trophy, X } from "lucide-react";
import {
  authApi,
  chatApi,
  ragApi,
  formatApiError,
  setApiStatusListener,
} from "./services/api";
import { setUser, clearUser, setAuthLoading } from "./store/slices/userSlice";
import {
  setConversations,
  setActiveConversation,
  setConversationsLoading,
} from "./store/slices/conversationSlice";
import {
  setMessages,
  setMessagesLoading,
  clearMessages,
} from "./store/slices/messageSlice";
import {
  setNotice,
  setCommandPaletteOpen,
  setShortcutsOpen,
  setAchievementsOpen,
  setBillingOpen,
  setDocsOpen,
  setSystemStatusOpen,
  setSettingsOpen,
  setQuickTourOpen,
  setWarRoomOpen,
  setFlowsOpen,
  closeMindMap,
  closeShareModal,
  setBranches,
  setDocsCount,
  setServerStatus,
  setColdStartVisible,
  clearRecentUnlock,
} from "./store/slices/uiSlice";
import { playFanfare } from "./utils/sound";
import LoginGate from "./components/common/LoginGate";
import NebulaLogo from "./components/NebulaLogo";
import Lightbox from "./components/common/Lightbox";
import NebulaCanvas from "./components/common/NebulaCanvas";
import ConfettiCanvas from "./components/common/ConfettiCanvas";
import DropOverlay from "./components/common/DropOverlay";
import ColdStartBanner from "./components/common/ColdStartBanner";
import CustomCursor from "./components/common/CustomCursor";
import ToastStack from "./components/common/ToastStack";
import Sidebar from "./components/layout/Sidebar";
import ChatArea from "./components/chat/ChatArea";

const AchievementsModal = lazy(() => import("./components/common/AchievementsModal"));
const CommandPalette = lazy(() => import("./components/common/CommandPalette"));
const ShortcutsModal = lazy(() => import("./components/common/ShortcutsModal"));
const ArtifactPanel = lazy(() => import("./components/artifact/ArtifactPanel"));
const BillingModal = lazy(() => import("./components/billing/BillingModal"));
const DocsManagerModal = lazy(() => import("./components/common/DocsManagerModal"));
const SystemStatusModal = lazy(() => import("./components/common/SystemStatusModal"));
const SettingsModal = lazy(() => import("./components/common/SettingsModal"));
const WarRoomModal = lazy(() => import("./components/studio/WarRoomModal"));
const FlowsModal = lazy(() => import("./components/studio/FlowsModal"));
const MindMapModal = lazy(() => import("./components/studio/MindMapModal"));
const ShareCardModal = lazy(() => import("./components/studio/ShareCardModal"));
const QuickTourModal = lazy(() => import("./components/common/QuickTourModal"));

export default function App() {
  const dispatch = useDispatch();
  const [stagedPrompt, setStagedPrompt] = useState(null);
  const { isAuthenticated, loading, authChecked } = useSelector((state) => state.user);
  const activeConversationId = useSelector((state) => state.conversations.activeId);
  const {
    theme,
    fontScale,
    reducedMotion,
    commandPaletteOpen,
    shortcutsOpen,
    recentUnlock,
    soundEnabled,
  } = useSelector((state) => state.ui);

  useEffect(() => {
    setApiStatusListener((status) => dispatch(setServerStatus(status)));
    return () => setApiStatusListener(null);
  }, [dispatch]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.setAttribute("data-font-scale", fontScale || "standard");
    if (reducedMotion) {
      root.classList.add("reduced-motion");
    } else {
      root.classList.remove("reduced-motion");
    }
  }, [theme, fontScale, reducedMotion]);

  useEffect(() => {
    if (!recentUnlock) return;
    playFanfare(soundEnabled);
    const timer = setTimeout(() => {
      dispatch(clearRecentUnlock());
    }, 4200);
    return () => clearTimeout(timer);
  }, [recentUnlock, soundEnabled, dispatch]);

  useEffect(() => {
    let active = true;
    const coldTimer = setTimeout(() => {
      if (active) dispatch(setColdStartVisible(true));
    }, 4000);
    async function restoreSession() {
      if (!isAuthenticated) {
        dispatch(setAuthLoading(true));
      }
      try {
        const { data } = await authApi.me();
        if (active) {
          dispatch(setUser(data.user));
        }
      } catch {
        if (active) {
          dispatch(clearUser());
        }
      } finally {
        clearTimeout(coldTimer);
        if (active) dispatch(setColdStartVisible(false));
      }
    }
    restoreSession();
    return () => {
      active = false;
      clearTimeout(coldTimer);
    };
  }, [dispatch]);

  const loadMessages = useCallback(
    async (conversationId) => {
      if (!conversationId) {
        dispatch(clearMessages());
        return;
      }
      dispatch(setMessagesLoading(true));
      try {
        const { data } = await chatApi.getMessages(conversationId);
        dispatch(setMessages(data.messages || []));
      } catch (err) {
        dispatch(clearMessages());
        dispatch(setNotice(formatApiError(err, "Could not load messages.")));
      }
    },
    [dispatch]
  );

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    async function fetchConversations() {
      dispatch(setConversationsLoading(true));
      try {
        const { data } = await chatApi.getConversations();
        const list = data.conversations || [];
        if (active) {
          dispatch(setConversations(list));
          if (list.length > 0) {
            dispatch(setActiveConversation(list[0]._id));
            loadMessages(list[0]._id);
          } else {
            dispatch(setActiveConversation(null));
            dispatch(clearMessages());
          }
        }
      } catch (err) {
        if (active) {
          dispatch(setConversations([]));
          dispatch(setNotice(formatApiError(err, "Could not load conversations.")));
        }
      }
    }
    fetchConversations();
    try {
      if (!localStorage.getItem("nebula-tour-seen")) {
        setTimeout(() => {
          if (active) dispatch(setQuickTourOpen(true));
        }, 900);
      }
    } catch {
      // Ignore storage errors.
    }
    ragApi
      .getDocuments()
      .then(({ data }) => {
        if (active) dispatch(setDocsCount((data.documents || []).length));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated, dispatch, loadMessages]);

  useEffect(() => {
    if (!isAuthenticated || !activeConversationId) {
      dispatch(setBranches([]));
      return;
    }
    let active = true;
    chatApi
      .getBranches(activeConversationId)
      .then(({ data }) => {
        if (active) dispatch(setBranches(data.branches || []));
      })
      .catch(() => {
        if (active) dispatch(setBranches([]));
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, activeConversationId, dispatch]);

  const handleNewChat = useCallback(() => {
    dispatch(setActiveConversation(null));
    dispatch(clearMessages());
  }, [dispatch]);

  useEffect(() => {
    if (!isAuthenticated) return;
    function onKeyDown(e) {
      const target = e.target;
      const isTyping =
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        dispatch(setCommandPaletteOpen(!commandPaletteOpen));
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        handleNewChat();
        return;
      }

      if (e.key === "?" && !isTyping) {
        e.preventDefault();
        dispatch(setShortcutsOpen(!shortcutsOpen));
        return;
      }

      if (e.key === "Escape") {
        dispatch(setCommandPaletteOpen(false));
        dispatch(setShortcutsOpen(false));
        dispatch(setAchievementsOpen(false));
        dispatch(setBillingOpen(false));
        dispatch(setDocsOpen(false));
        dispatch(setSystemStatusOpen(false));
        dispatch(setSettingsOpen(false));
        dispatch(setQuickTourOpen(false));
        dispatch(setWarRoomOpen(false));
        dispatch(setFlowsOpen(false));
        dispatch(closeMindMap());
        dispatch(closeShareModal());
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAuthenticated, commandPaletteOpen, shortcutsOpen, dispatch, handleNewChat]);

  if (!authChecked || loading) {
    return (
      <div className="nebula-bg flex h-screen w-full flex-col items-center justify-center gap-4">
        <NebulaCanvas />
        <NebulaLogo
          size={88}
          showText={false}
          className="relative z-10 rounded-[18px] shadow-2xl shadow-violet-950/40"
        />
        <div className="relative z-10 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin text-sky-500" />
          <span>Loading Nebula AI...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginGate />;
  }

  return (
    <div className="nebula-bg relative flex h-screen overflow-hidden">
      <NebulaCanvas />
      <CustomCursor />
      <ConfettiCanvas />

      <div className="relative z-10 flex h-full w-full min-w-0 overflow-hidden">
        <Sidebar onSelectConversation={loadMessages} onNewChat={handleNewChat} />
        <ChatArea
          onSelectConversation={loadMessages}
          stagedPrompt={stagedPrompt}
          onClearStagedPrompt={() => setStagedPrompt(null)}
        />
        <Suspense fallback={null}>
          <ArtifactPanel />
        </Suspense>
      </div>

      {recentUnlock && (
        <div className="glass-strong animate-float-up fixed right-4 bottom-4 z-[60] flex max-w-xs items-center gap-3 rounded-2xl border border-amber-500/40 px-4 py-3 shadow-2xl">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-amber-500 text-white">
            <Trophy className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-500">
              Achievement Unlocked
            </p>
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {recentUnlock.title}
            </p>
          </div>
          <button
            type="button"
            onClick={() => dispatch(clearRecentUnlock())}
            className="text-slate-400 hover:text-rose-500"
            aria-label="Dismiss achievement notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <ColdStartBanner />
      <ToastStack />
      <Suspense fallback={null}>
        <AchievementsModal />
        <CommandPalette onNewChat={handleNewChat} />
        <ShortcutsModal />
        <BillingModal />
        <DocsManagerModal />
        <SystemStatusModal />
        <SettingsModal />
        <WarRoomModal />
        <FlowsModal
          onStagePrompt={(text, agent) => setStagedPrompt({ text, agent })}
        />
        <MindMapModal
          onAskNebula={(text) => setStagedPrompt({ text, agent: "chat" })}
        />
        <ShareCardModal />
        <QuickTourModal />
      </Suspense>
      <DropOverlay />
      <Lightbox />
    </div>
  );
}
