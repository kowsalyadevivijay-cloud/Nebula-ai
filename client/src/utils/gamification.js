const STORAGE_KEY = "nebula-explorer-stats";

export const LEVELS = [
  { level: 1, title: "Novice Spark", minXp: 0 },
  { level: 2, title: "Prompt Alchemist", minXp: 80 },
  { level: 3, title: "App Builder", minXp: 200 },
  { level: 4, title: "Agent Commander", minXp: 380 },
  { level: 5, title: "Cosmic Architect", minXp: 650 },
];

export const XP_REWARDS = {
  chat: 10,
  auto: 10,
  search: 15,
  coding: 25,
  pdf: 25,
  ppt: 25,
  vision: 30,
  rag: 20,
};

export const ACHIEVEMENTS = [
  {
    id: "first_contact",
    title: "First Contact",
    description: "Send your first message in Nebula AI.",
    metric: "chats",
    goal: 1,
    color: "from-blue-600 via-sky-500 to-violet-600",
  },
  {
    id: "web_explorer",
    title: "Web Explorer",
    description: "Run your first live web search.",
    metric: "searches",
    goal: 1,
    color: "from-sky-500 to-cyan-500",
  },
  {
    id: "the_architect",
    title: "The Architect",
    description: "Open or build a live sandboxed coding app.",
    metric: "codes",
    goal: 1,
    color: "from-violet-500 to-amber-500",
  },
  {
    id: "document_sorcerer",
    title: "Document Sorcerer",
    description: "Create a PDF report or PPT presentation.",
    metric: "docsGenerated",
    goal: 1,
    color: "from-amber-500 to-orange-500",
  },
  {
    id: "visual_alchemist",
    title: "Visual Alchemist",
    description: "Generate your first AI visual asset.",
    metric: "images",
    goal: 1,
    color: "from-fuchsia-500 to-indigo-500",
  },
  {
    id: "context_master",
    title: "Context Master",
    description: "Upload a PDF or TXT document for RAG.",
    metric: "ragUploads",
    goal: 1,
    color: "from-blue-500 to-violet-500",
  },
  {
    id: "debate_master",
    title: "Debate Master",
    description: "Run your first AI War Room debate.",
    metric: "debates",
    goal: 1,
    color: "from-blue-500 to-rose-500",
  },
  {
    id: "flow_architect",
    title: "Flow Architect",
    description: "Complete a Nebula Flows relay pipeline.",
    metric: "flows",
    goal: 1,
    color: "from-cyan-500 to-sky-500",
  },
  {
    id: "timeline_traveler",
    title: "Timeline Traveler",
    description: "Fork a conversation into a parallel branch.",
    metric: "branches",
    goal: 1,
    color: "from-violet-500 to-fuchsia-500",
  },
];

export const AGENT_METRIC_MAP = {
  auto: "chats",
  chat: "chats",
  search: "searches",
  coding: "codes",
  pdf: "docsGenerated",
  ppt: "docsGenerated",
  vision: "images",
  rag: "ragUploads",
  debate: "debates",
  flow: "flows",
  branch: "branches",
};

const DEFAULT_STATS = {
  xp: 0,
  counts: {
    chats: 0,
    searches: 0,
    codes: 0,
    docsGenerated: 0,
    images: 0,
    ragUploads: 0,
    debates: 0,
    flows: 0,
    branches: 0,
  },
  unlocked: [],
};

export function loadExplorerStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw);
    return {
      xp: Number(parsed?.xp) || 0,
      counts: {
        ...DEFAULT_STATS.counts,
        ...(parsed?.counts || {}),
      },
      unlocked: Array.isArray(parsed?.unlocked) ? parsed.unlocked : [],
    };
  } catch {
    return DEFAULT_STATS;
  }
}

export function saveExplorerStats(stats) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors in restricted browsers.
  }
}

export function getLevelInfo(xp = 0) {
  let current = LEVELS[0];
  let next = LEVELS[1] || null;
  for (let i = 0; i < LEVELS.length; i += 1) {
    if (xp >= LEVELS[i].minXp) {
      current = LEVELS[i];
      next = LEVELS[i + 1] || null;
    }
  }
  if (!next) {
    return {
      ...current,
      nextMinXp: current.minXp,
      progress: 100,
      xpIntoLevel: xp - current.minXp,
      xpNeeded: 0,
    };
  }
  const span = next.minXp - current.minXp;
  const into = xp - current.minXp;
  return {
    ...current,
    nextMinXp: next.minXp,
    progress: Math.min(100, Math.round((into / span) * 100)),
    xpIntoLevel: into,
    xpNeeded: Math.max(0, next.minXp - xp),
  };
}
