import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Sparkles,
  Plus,
  MessageSquare,
  GitBranch,
  Swords,
  Workflow,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  User,
  Coins,
  LogOut,
  X,
  Search,
  BookOpen,
  Pin,
  Pencil,
  Trash2,
  Check,
  Trophy,
  Sliders,
  Keyboard,
  Activity,
  ChevronUp,
} from "lucide-react";
import { signOut } from "firebase/auth";
import { auth } from "../../config/firebase";
import { authApi, chatApi } from "../../services/api";
import { clearUser, clearCreditDelta } from "../../store/slices/userSlice";
import {
  resetConversations,
  setActiveConversation,
  togglePinLocal,
  updateConversationTitle,
  removeConversation,
} from "../../store/slices/conversationSlice";
import { clearMessages } from "../../store/slices/messageSlice";
import {
  toggleTheme,
  toggleSidebarCollapsed,
  setSidebarOpen,
  setBillingOpen,
  setDocsOpen,
  setSystemStatusOpen,
  setSettingsOpen,
  setQuickTourOpen,
  setWarRoomOpen,
  setFlowsOpen,
  setAchievementsOpen,
  setShortcutsOpen,
  pushToast,
} from "../../store/slices/uiSlice";
import ExplorerStats from "./ExplorerStats";
import NebulaLogo from "../NebulaLogo";

function groupConversationsByDate(list) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86400000;
  const startOfWeek = startOfToday - 6 * 86400000;

  const groups = {
    Pinned: [],
    Today: [],
    Yesterday: [],
    "Previous 7 Days": [],
    Older: [],
  };

  for (const conv of list) {
    if (conv.pinned) {
      groups.Pinned.push(conv);
      continue;
    }
    const ts = new Date(conv.updatedAt || conv.createdAt || 0).getTime();
    if (ts >= startOfToday) groups.Today.push(conv);
    else if (ts >= startOfYesterday) groups.Yesterday.push(conv);
    else if (ts >= startOfWeek) groups["Previous 7 Days"].push(conv);
    else groups.Older.push(conv);
  }

  return Object.entries(groups).filter(([, items]) => items.length > 0);
}

export default function Sidebar({ onSelectConversation, onNewChat }) {
  const dispatch = useDispatch();
  const { user, creditDelta } = useSelector((state) => state.user);
  const { items: conversations, activeId, loading: convsLoading } = useSelector(
    (state) => state.conversations
  );
  const { theme, sidebarOpen, sidebarCollapsed, docsCount } = useSelector((state) => state.ui);

  const [avatarFailed, setAvatarFailed] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editingTitle, setEditingTitle] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState("");
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const searchRef = useRef(null);

  useEffect(() => {
    if (!creditDelta) return;
    const timer = setTimeout(() => dispatch(clearCreditDelta()), 1350);
    return () => clearTimeout(timer);
  }, [creditDelta, dispatch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchText.trim().toLowerCase());
    }, 150);
    return () => clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    function onKeyDown(e) {
      const target = e.target;
      const typing =
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (e.key === "/" && !typing && !sidebarCollapsed) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarCollapsed]);

  const filteredConversations = useMemo(() => {
    if (!debouncedQuery) return conversations;
    return conversations.filter((conv) =>
      (conv.title || "New Chat").toLowerCase().includes(debouncedQuery)
    );
  }, [conversations, debouncedQuery]);

  const grouped = useMemo(
    () => groupConversationsByDate(filteredConversations),
    [filteredConversations]
  );

  const credits = user?.credits ?? 0;
  const lowCredits = credits <= 15;

  async function handleLogout() {
    setProfileMenuOpen(false);
    try {
      await authApi.logout();
    } catch {
      // Clear local state even if request fails.
    }
    if (auth) {
      await signOut(auth).catch(() => {});
    }
    dispatch(clearUser());
    dispatch(resetConversations());
    dispatch(clearMessages());
    dispatch(setSidebarOpen(false));
  }

  async function handleTogglePin(e, conv) {
    e.stopPropagation();
    const nextPinned = !conv.pinned;
    dispatch(togglePinLocal({ conversationId: conv._id, pinned: nextPinned }));
    try {
      await chatApi.pinConversation(conv._id, nextPinned);
    } catch {
      dispatch(togglePinLocal({ conversationId: conv._id, pinned: !nextPinned }));
      dispatch(pushToast({ type: "error", message: "Could not update pin state." }));
    }
  }

  async function handleSaveRename(convId) {
    const clean = editingTitle.trim().slice(0, 40);
    setEditingId("");
    if (!clean) return;
    try {
      await chatApi.updateConversation(convId, clean);
      dispatch(updateConversationTitle({ conversationId: convId, title: clean }));
    } catch {
      dispatch(pushToast({ type: "error", message: "Could not rename chat." }));
    }
  }

  async function handleDelete(convId) {
    try {
      await chatApi.deleteConversation(convId);
      dispatch(removeConversation(convId));
      if (convId === activeId) {
        dispatch(clearMessages());
      }
      dispatch(pushToast({ type: "success", message: "Conversation deleted." }));
    } catch {
      dispatch(pushToast({ type: "error", message: "Could not delete conversation." }));
    } finally {
      setConfirmDeleteId("");
    }
  }

  const sidebarContent = (isCompact) => (
    <div className="glass-strong flex h-full flex-col border-r bg-[var(--bg-sidebar)]">
      <div
        className={`flex h-14 items-center border-b border-[var(--glass-border)] px-3 ${
          isCompact ? "justify-center" : "justify-between"
        }`}
      >
        {!isCompact && (
          <div className="flex min-w-0 items-center gap-2.5">
            <NebulaLogo
              size={34}
              showText={false}
              className="shrink-0 rounded-[7px] shadow-md shadow-violet-950/25"
            />
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                Nebula AI
              </span>
              <span className="rounded-full border border-sky-500/25 bg-sky-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">
                {user?.plan || "free"}
              </span>
            </div>
          </div>
        )}

        <div className={`flex items-center gap-0.5 ${isCompact ? "flex-col gap-1.5 py-1" : ""}`}>
          {isCompact && (
            <NebulaLogo
              size={34}
              showText={false}
              className="shrink-0 rounded-[7px] shadow-md shadow-violet-950/25"
            />
          )}
          <button
            type="button"
            onClick={() => dispatch(toggleTheme())}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Daylight mode" : "Obsidian mode"}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition hover:bg-[var(--surface-hover)] hover:text-sky-500 dark:text-slate-400"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => dispatch(toggleSidebarCollapsed())}
            aria-label={isCompact ? "Expand sidebar" : "Collapse sidebar"}
            title={isCompact ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition hover:bg-[var(--surface-hover)] hover:text-sky-500 lg:flex dark:text-slate-400"
          >
            {isCompact ? <PanelLeftOpen className="h-3.5 w-3.5" /> : <PanelLeftClose className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => dispatch(setSidebarOpen(false))}
            aria-label="Close sidebar"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-[var(--surface-hover)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="p-2.5">
        {isCompact ? (
          <button
            type="button"
            onClick={() => {
              dispatch(setSidebarOpen(false));
              onNewChat?.();
            }}
            aria-label="New chat"
            title="New Chat (Ctrl+Shift+O)"
            className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 via-sky-500 to-violet-600 text-white shadow-md shadow-blue-500/20 transition hover:brightness-110"
          >
            <Plus className="h-4 w-4" />
          </button>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                dispatch(setSidebarOpen(false));
                onNewChat?.();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-sky-500 to-violet-600 px-3 py-2 text-xs font-semibold text-white shadow-md shadow-blue-500/20 transition hover:brightness-110 active:scale-[0.99]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Chat</span>
            </button>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchRef}
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search chats..."
                className="w-full rounded-xl border border-[var(--glass-border)] bg-white/50 py-1.5 pr-7 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-sky-500/50 focus:outline-none dark:bg-white/[0.03] dark:text-slate-100"
              />
              <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-[var(--glass-border)] px-1 font-mono text-[9px] text-slate-400">
                /
              </kbd>
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {convsLoading ? (
          <div className="space-y-2 px-1 pt-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="animate-shimmer relative h-8 overflow-hidden rounded-lg bg-slate-200/50 dark:bg-white/[0.04]"
              />
            ))}
          </div>
        ) : grouped.length === 0 ? (
          !isCompact && (
            <p className="px-2 py-6 text-center text-xs text-slate-400 dark:text-slate-500">
              {debouncedQuery ? "No matching chats." : "Start a new chat above."}
            </p>
          )
        ) : (
          <div className="space-y-3">
            {grouped.map(([label, items]) => (
              <div key={label}>
                {!isCompact && (
                  <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                    {label}
                  </p>
                )}
                <div className="space-y-0.5">
                  {items.map((conv) => {
                    const isActive = conv._id === activeId;
                    const isEditing = editingId === conv._id;
                    const isConfirming = confirmDeleteId === conv._id;

                    return (
                      <div
                        key={conv._id}
                        onClick={() => {
                          if (isEditing || isConfirming) return;
                          dispatch(setActiveConversation(conv._id));
                          dispatch(setSidebarOpen(false));
                          onSelectConversation?.(conv._id);
                        }}
                        title={conv.title || "New Chat"}
                        className={`group relative flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-xs transition ${
                          isCompact ? "justify-center" : ""
                        } ${
                          isActive
                            ? "bg-sky-500/12 font-medium text-sky-700 dark:text-sky-300"
                            : "text-slate-600 hover:bg-[var(--surface-hover)] hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                        }`}
                      >
                        {isActive && !isCompact && (
                          <span className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full bg-gradient-to-b from-sky-400 to-violet-500" />
                        )}
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        {!isCompact && (
                          <>
                            {isEditing ? (
                              <div
                                className="flex min-w-0 flex-1 items-center gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="text"
                                  autoFocus
                                  value={editingTitle}
                                  maxLength={40}
                                  onChange={(e) => setEditingTitle(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") handleSaveRename(conv._id);
                                    if (e.key === "Escape") setEditingId("");
                                  }}
                                  className="min-w-0 flex-1 rounded border border-sky-500/50 bg-transparent px-1.5 py-0.5 text-xs focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveRename(conv._id)}
                                  aria-label="Save title"
                                  className="text-sky-500"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <>
                                <span
                                  key={`${conv._id}-${conv.title}`}
                                  className="animate-title-fade min-w-0 flex-1 truncate"
                                >
                                  {conv.title || "New Chat"}
                                </span>
                                {conv.parentConversationId && (
                                  <span
                                    title="Forked branch"
                                    className="inline-flex shrink-0 items-center rounded bg-violet-500/15 px-1 py-0.5 text-[9px] font-semibold text-violet-400"
                                  >
                                    <GitBranch className="h-2.5 w-2.5" />
                                  </span>
                                )}
                                <div
                                  className={`flex shrink-0 items-center gap-0.5 ${
                                    isConfirming
                                      ? "opacity-100"
                                      : "opacity-0 transition group-hover:opacity-100"
                                  }`}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {isConfirming ? (
                                    <button
                                      type="button"
                                      onClick={() => handleDelete(conv._id)}
                                      className="rounded bg-rose-500 px-1.5 py-0.5 text-[10px] font-semibold text-white"
                                    >
                                      Delete
                                    </button>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        onClick={(e) => handleTogglePin(e, conv)}
                                        aria-label={conv.pinned ? "Unpin chat" : "Pin chat"}
                                        title={conv.pinned ? "Unpin" : "Pin"}
                                        className={`rounded p-1 hover:bg-white/10 ${
                                          conv.pinned ? "text-sky-400" : "text-slate-400"
                                        }`}
                                      >
                                        <Pin className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingId(conv._id);
                                          setEditingTitle(conv.title || "");
                                        }}
                                        aria-label="Rename chat"
                                        title="Rename"
                                        className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-sky-400"
                                      >
                                        <Pencil className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(conv._id)}
                                        aria-label="Delete chat"
                                        title="Delete"
                                        className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="relative border-t border-[var(--glass-border)] p-2.5">
        {profileMenuOpen && !isCompact && (
          <div className="glass-strong animate-float-up absolute right-2.5 bottom-[74px] left-2.5 z-30 space-y-1 rounded-2xl border p-2 text-xs shadow-2xl">
            <div className="px-2 pb-1.5">
              <ExplorerStats compact={false} />
            </div>

            <p className="px-2.5 pt-1 text-[9px] font-semibold uppercase tracking-widest text-slate-400">
              Create
            </p>
            {[
              { label: "AI War Room", icon: Swords, action: () => dispatch(setWarRoomOpen(true)) },
              { label: "Nebula Flows", icon: Workflow, action: () => dispatch(setFlowsOpen(true)) },
              { label: `Docs Nexus (${docsCount})`, icon: BookOpen, action: () => dispatch(setDocsOpen(true)) },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    item.action();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-slate-700 transition hover:bg-sky-500/12 hover:text-sky-600 dark:text-slate-200 dark:hover:text-sky-300"
                >
                  <Icon className="h-3.5 w-3.5 text-sky-500" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <p className="px-2.5 pt-1.5 text-[9px] font-semibold uppercase tracking-widest text-slate-400">
              Explore
            </p>
            {[
              { label: "Achievements", icon: Trophy, action: () => dispatch(setAchievementsOpen(true)) },
              { label: "Quick Tour", icon: Sparkles, action: () => dispatch(setQuickTourOpen(true)) },
              { label: "Keyboard Shortcuts", icon: Keyboard, action: () => dispatch(setShortcutsOpen(true)) },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    item.action();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-slate-700 transition hover:bg-sky-500/12 hover:text-sky-600 dark:text-slate-200 dark:hover:text-sky-300"
                >
                  <Icon className="h-3.5 w-3.5 text-sky-500" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <p className="px-2.5 pt-1.5 text-[9px] font-semibold uppercase tracking-widest text-slate-400">
              Account
            </p>
            {[
              { label: "Upgrade Plan", icon: Coins, action: () => dispatch(setBillingOpen(true)) },
              { label: "Settings", icon: Sliders, action: () => dispatch(setSettingsOpen(true)) },
              { label: "System Status", icon: Activity, action: () => dispatch(setSystemStatusOpen(true)) },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    item.action();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-slate-700 transition hover:bg-sky-500/12 hover:text-sky-600 dark:text-slate-200 dark:hover:text-sky-300"
                >
                  <Icon className="h-3.5 w-3.5 text-sky-500" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <div className="border-t border-[var(--glass-border)] pt-1">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-rose-500 transition hover:bg-rose-500/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        )}

        {isCompact ? (
          <div className="flex flex-col items-center gap-2">
            <ExplorerStats compact />
            <button
              type="button"
              onClick={() => dispatch(setBillingOpen(true))}
              aria-label="Billing and credits"
              title={`${credits} credits`}
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                lowCredits ? "bg-rose-500/15 text-rose-500" : "text-sky-500 hover:bg-[var(--surface-hover)]"
              }`}
            >
              <Coins className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign Out"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setProfileMenuOpen((prev) => !prev)}
            className="flex w-full items-center gap-2.5 rounded-xl border border-[var(--glass-border)] bg-white/45 p-2 text-left transition hover:border-sky-500/35 dark:bg-white/[0.03]"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sky-500/15 text-sky-500">
              {user?.avatar && !avatarFailed ? (
                <img
                  src={user.avatar}
                  alt={user.name || "User"}
                  className="h-full w-full object-cover"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <User className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                {user?.name || "User"}
              </p>
              <div className="relative flex items-center gap-1.5">
                <span
                  className={`tabular-nums text-[11px] font-semibold ${
                    lowCredits ? "text-rose-500" : "text-sky-600 dark:text-sky-400"
                  }`}
                >
                  {credits} cr
                </span>
                <span className="text-[10px] uppercase text-slate-400">{user?.plan || "free"}</span>
                {creditDelta && (
                  <span
                    key={creditDelta.nonce}
                    className="animate-credit-float pointer-events-none absolute -top-4 left-8 rounded-full bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-400 ring-1 ring-rose-500/35"
                  >
                    {creditDelta.amount > 0 ? `+${creditDelta.amount}` : creditDelta.amount} cr
                  </span>
                )}
              </div>
            </div>
            <ChevronUp
              className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                profileMenuOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden shrink-0 transition-[width] duration-200 lg:block ${
          sidebarCollapsed ? "w-[64px]" : "w-[268px]"
        }`}
      >
        {sidebarContent(sidebarCollapsed)}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => dispatch(setSidebarOpen(false))}
          />
          <aside className="relative z-10 h-full w-[268px] max-w-[82vw]">
            {sidebarContent(false)}
          </aside>
        </div>
      )}
    </>
  );
}
