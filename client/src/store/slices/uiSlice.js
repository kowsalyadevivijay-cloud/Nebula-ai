import { createSlice } from "@reduxjs/toolkit";
import {
  ACHIEVEMENTS,
  AGENT_METRIC_MAP,
  XP_REWARDS,
  loadExplorerStats,
  saveExplorerStats,
} from "../../utils/gamification";

function getInitialTheme() {
  try {
    const stored = localStorage.getItem("nebula-theme");
    if (stored === "light" || stored === "dark") {
      return stored;
    }
  } catch {
    return "dark";
  }
  return "dark";
}

function getInitialBool(key, fallback) {
  try {
    const stored = localStorage.getItem(key);
    if (stored === "true") return true;
    if (stored === "false") return false;
  } catch {
    return fallback;
  }
  return fallback;
}

function getInitialVoiceLang() {
  try {
    const stored = localStorage.getItem("nebula-voice-lang");
    if (stored === "en-IN" || stored === "en-US" || stored === "ta-IN") {
      return stored;
    }
  } catch {
    return "en-US";
  }
  return "en-US";
}

function getInitialFontScale() {
  try {
    const val = localStorage.getItem("nebula-font-scale");
    if (val === "compact" || val === "standard" || val === "comfortable") {
      return val;
    }
  } catch {
    return "standard";
  }
  return "standard";
}

function getInitialReplyLanguage() {
  try {
    const val = localStorage.getItem("nebula-reply-lang");
    if (val === "auto" || val === "en" || val === "tanglish" || val === "ta") {
      return val;
    }
  } catch {
    return "auto";
  }
  return "auto";
}

function getInitialReadSpeed() {
  try {
    const val = Number(localStorage.getItem("nebula-read-speed"));
    if (val === 0.85 || val === 1) return val;
  } catch {
    return 1;
  }
  return 1;
}

const initialState = {
  theme: getInitialTheme(),
  soundEnabled: getInitialBool("nebula-sound", false),
  questDismissed: getInitialBool("nebula-quest-dismissed", false),
  fontScale: getInitialFontScale(),
  cursorGlow: getInitialBool("nebula-cursor-glow", true),
  reducedMotion: getInitialBool("nebula-reduced-motion", false),
  sidebarOpen: false,
  sidebarCollapsed: false,
  artifactOpen: false,
  activeArtifact: null,
  artifactHistory: [],
  billingOpen: false,
  docsOpen: false,
  systemStatusOpen: false,
  settingsOpen: false,
  quickTourOpen: false,
  warRoomOpen: false,
  flowsOpen: false,
  mindMapOpen: false,
  mindMapSource: null,
  shareModalOpen: false,
  shareSource: null,
  ambientMode: "off",
  ambientVolume: 0.25,
  branches: [],
  achievementsOpen: false,
  commandPaletteOpen: false,
  shortcutsOpen: false,
  lightboxImage: null,
  selectedAgent: "auto",
  vibe: "friendly",
  replyLanguage: getInitialReplyLanguage(),
  readSpeed: getInitialReadSpeed(),
  voiceLang: getInitialVoiceLang(),
  activeDocs: [],
  docsCount: 0,
  serverStatus: "checking",
  coldStartVisible: false,
  notice: null,
  toasts: [],
  recentUnlock: null,
  confettiNonce: 0,
  dragOverlayVisible: false,
  explorer: loadExplorerStats(),
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    toggleTheme(state) {
      state.theme = state.theme === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("nebula-theme", state.theme);
      } catch {
        // Ignore storage errors.
      }
    },
    setTheme(state, action) {
      state.theme = action.payload === "light" ? "light" : "dark";
      try {
        localStorage.setItem("nebula-theme", state.theme);
      } catch {
        // Ignore storage errors.
      }
    },
    toggleSound(state) {
      state.soundEnabled = !state.soundEnabled;
      try {
        localStorage.setItem("nebula-sound", String(state.soundEnabled));
      } catch {
        // Ignore storage errors.
      }
    },
    dismissQuestStrip(state) {
      state.questDismissed = true;
      try {
        localStorage.setItem("nebula-quest-dismissed", "true");
      } catch {
        // Ignore storage errors.
      }
    },
    setSidebarOpen(state, action) {
      state.sidebarOpen = action.payload;
    },
    toggleSidebarCollapsed(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setArtifactOpen(state, action) {
      state.artifactOpen = action.payload;
    },
    setActiveArtifact(state, action) {
      const artifact = action.payload;
      state.activeArtifact = artifact;
      if (artifact) {
        state.artifactOpen = true;
        const alreadyExists = state.artifactHistory.some(
          (entry) => entry.id === artifact.id
        );
        if (!alreadyExists) {
          const scopeId = artifact.conversationId || null;
          const sameScopeCount = state.artifactHistory.filter(
            (entry) => (entry.conversationId || null) === scopeId
          ).length;
          const versionNum = sameScopeCount + 1;
          state.artifactHistory.unshift({
            id: artifact.id || `v-${Date.now()}`,
            conversationId: scopeId,
            label: artifact.label || `v${versionNum} (${artifact.title || "Snapshot"})`,
            title: artifact.title || "Artifact",
            type: artifact.type || "code",
            files: artifact.files || [],
            createdAt: artifact.createdAt || new Date().toISOString(),
          });
          if (state.artifactHistory.length > 20) {
            state.artifactHistory.pop();
          }
        }
      }
    },
    selectArtifactVersion(state, action) {
      const found = state.artifactHistory.find(
        (entry) => entry.id === action.payload
      );
      if (found) {
        state.activeArtifact = found;
      }
    },
    setBillingOpen(state, action) {
      state.billingOpen = action.payload;
    },
    setDocsOpen(state, action) {
      state.docsOpen = action.payload;
    },
    setSystemStatusOpen(state, action) {
      state.systemStatusOpen = action.payload;
    },
    setSettingsOpen(state, action) {
      state.settingsOpen = action.payload;
    },
    setQuickTourOpen(state, action) {
      state.quickTourOpen = Boolean(action.payload);
    },
    setReplyLanguage(state, action) {
      state.replyLanguage = action.payload;
      try {
        localStorage.setItem("nebula-reply-lang", action.payload);
      } catch {
        // Ignore storage errors.
      }
    },
    setReadSpeed(state, action) {
      state.readSpeed = Number(action.payload) === 0.85 ? 0.85 : 1;
      try {
        localStorage.setItem("nebula-read-speed", String(state.readSpeed));
      } catch {
        // Ignore storage errors.
      }
    },
    setWarRoomOpen(state, action) {
      state.warRoomOpen = action.payload;
    },
    setFlowsOpen(state, action) {
      state.flowsOpen = action.payload;
    },
    openMindMap(state, action) {
      state.mindMapSource = action.payload || null;
      state.mindMapOpen = true;
    },
    closeMindMap(state) {
      state.mindMapOpen = false;
      state.mindMapSource = null;
    },
    openShareModal(state, action) {
      state.shareSource = action.payload || null;
      state.shareModalOpen = true;
    },
    closeShareModal(state) {
      state.shareModalOpen = false;
      state.shareSource = null;
    },
    setAmbientState(state, action) {
      if (action.payload?.mode !== undefined) state.ambientMode = action.payload.mode;
      if (action.payload?.volume !== undefined) state.ambientVolume = action.payload.volume;
    },
    setBranches(state, action) {
      state.branches = Array.isArray(action.payload) ? action.payload : [];
    },
    setFontScale(state, action) {
      state.fontScale = action.payload;
      try {
        localStorage.setItem("nebula-font-scale", action.payload);
      } catch {
        // Ignore storage errors.
      }
    },
    setCursorGlow(state, action) {
      state.cursorGlow = Boolean(action.payload);
      try {
        localStorage.setItem("nebula-cursor-glow", String(state.cursorGlow));
      } catch {
        // Ignore storage errors.
      }
    },
    setReducedMotion(state, action) {
      state.reducedMotion = Boolean(action.payload);
      try {
        localStorage.setItem("nebula-reduced-motion", String(state.reducedMotion));
      } catch {
        // Ignore storage errors.
      }
    },
    pushToast(state, action) {
      const payload = action.payload || {};
      if (!payload.message) return;
      state.toasts.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: payload.type || "info",
        message: payload.message,
      });
      if (state.toasts.length > 4) {
        state.toasts.shift();
      }
    },
    dismissToast(state, action) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
    setVoiceLang(state, action) {
      state.voiceLang = action.payload;
      try {
        localStorage.setItem("nebula-voice-lang", action.payload);
      } catch {
        // Ignore storage errors.
      }
    },
    attachDoc(state, action) {
      const name = String(action.payload || "").trim();
      if (name && !state.activeDocs.includes(name)) {
        state.activeDocs.push(name);
      }
    },
    detachDoc(state, action) {
      state.activeDocs = state.activeDocs.filter((name) => name !== action.payload);
    },
    setDocsCount(state, action) {
      state.docsCount = Math.max(0, Number(action.payload) || 0);
    },
    setServerStatus(state, action) {
      state.serverStatus = action.payload;
    },
    setColdStartVisible(state, action) {
      state.coldStartVisible = Boolean(action.payload);
    },
    setAchievementsOpen(state, action) {
      state.achievementsOpen = action.payload;
    },
    setCommandPaletteOpen(state, action) {
      state.commandPaletteOpen = action.payload;
    },
    setShortcutsOpen(state, action) {
      state.shortcutsOpen = action.payload;
    },
    setLightboxImage(state, action) {
      state.lightboxImage = action.payload;
    },
    setSelectedAgent(state, action) {
      state.selectedAgent = action.payload;
    },
    setVibe(state, action) {
      state.vibe = action.payload;
    },
    setNotice(state, action) {
      state.notice = action.payload;
    },
    clearRecentUnlock(state) {
      state.recentUnlock = null;
    },
    triggerConfetti(state) {
      state.confettiNonce += 1;
    },
    setDragOverlayVisible(state, action) {
      state.dragOverlayVisible = action.payload;
    },
    recordExplorerAction(state, action) {
      const { agent = "auto", bonusXp = 0 } = action.payload || {};
      const metric = AGENT_METRIC_MAP[agent] || "chats";
      const xpGain = (XP_REWARDS[agent] || 10) + bonusXp;

      state.explorer.xp += xpGain;
      state.explorer.counts[metric] = (state.explorer.counts[metric] || 0) + 1;

      const newlyUnlocked = [];
      for (const badge of ACHIEVEMENTS) {
        const count = state.explorer.counts[badge.metric] || 0;
        if (count >= badge.goal && !state.explorer.unlocked.includes(badge.id)) {
          state.explorer.unlocked.push(badge.id);
          newlyUnlocked.push(badge);
        }
      }

      if (newlyUnlocked.length > 0) {
        state.recentUnlock = newlyUnlocked[0];
        state.confettiNonce += 1;
      }

      saveExplorerStats(state.explorer);
    },
  },
});

export const {
  toggleTheme,
  setTheme,
  toggleSound,
  dismissQuestStrip,
  setSidebarOpen,
  toggleSidebarCollapsed,
  setArtifactOpen,
  setActiveArtifact,
  selectArtifactVersion,
  setBillingOpen,
  setDocsOpen,
  setSystemStatusOpen,
  setSettingsOpen,
  setQuickTourOpen,
  setReplyLanguage,
  setReadSpeed,
  setWarRoomOpen,
  setFlowsOpen,
  openMindMap,
  closeMindMap,
  openShareModal,
  closeShareModal,
  setAmbientState,
  setBranches,
  setFontScale,
  setCursorGlow,
  setReducedMotion,
  pushToast,
  dismissToast,
  setVoiceLang,
  attachDoc,
  detachDoc,
  setDocsCount,
  setServerStatus,
  setColdStartVisible,
  setAchievementsOpen,
  setCommandPaletteOpen,
  setShortcutsOpen,
  setLightboxImage,
  setSelectedAgent,
  setVibe,
  setNotice,
  clearRecentUnlock,
  triggerConfetti,
  setDragOverlayVisible,
  recordExplorerAction,
} = uiSlice.actions;

export default uiSlice.reducer;
