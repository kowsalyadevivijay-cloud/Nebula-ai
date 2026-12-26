const ORB_PRESETS = {
  auto: {
    core: "radial-gradient(circle at 30% 28%, #bae6fd, #38bdf8 40%, #8b5cf6 74%, #1b1547)",
    glow: "0 0 44px rgba(56,189,248,0.52), 0 0 22px rgba(139,92,246,0.34), inset 0 0 22px rgba(255,255,255,0.36)",
    ringA: "rgba(56, 189, 248, 0.78)",
    ringB: "rgba(139, 92, 246, 0.64)",
    ringC: "rgba(186, 230, 253, 0.44)",
    speedA: "8s",
    speedB: "11s",
    speedC: "15s",
    pulse: "4.2s",
    morph: "7s",
    label: "Nebula Auto",
  },
  chat: {
    core: "radial-gradient(circle at 30% 28%, #bae6fd, #38bdf8 44%, #2563eb 78%, #172554)",
    glow: "0 0 40px rgba(56,189,248,0.48), inset 0 0 20px rgba(255,255,255,0.32)",
    ringA: "rgba(56, 189, 248, 0.7)",
    ringB: "rgba(96, 165, 250, 0.52)",
    ringC: "rgba(186, 230, 253, 0.36)",
    speedA: "11s",
    speedB: "14s",
    speedC: "18s",
    pulse: "5s",
    morph: "9s",
    label: "Calm Chat",
  },
  search: {
    core: "radial-gradient(circle at 32% 28%, #bae6fd, #0ea5e9 44%, #1d4ed8 76%, #172554)",
    glow: "0 0 46px rgba(14,165,233,0.58), inset 0 0 22px rgba(255,255,255,0.4)",
    ringA: "rgba(56, 189, 248, 0.9)",
    ringB: "rgba(96, 165, 250, 0.72)",
    ringC: "rgba(186, 230, 253, 0.55)",
    speedA: "3.4s",
    speedB: "4.6s",
    speedC: "6s",
    pulse: "2.4s",
    morph: "5s",
    label: "Web Radar",
  },
  coding: {
    core: "radial-gradient(circle at 28% 26%, #fde68a, #a855f7 45%, #4c1d95 76%, #1e1b4b)",
    glow: "0 0 48px rgba(168,85,247,0.58), 0 0 18px rgba(245,158,11,0.32), inset 0 0 22px rgba(255,255,255,0.36)",
    ringA: "rgba(192, 132, 252, 0.85)",
    ringB: "rgba(251, 191, 36, 0.72)",
    ringC: "rgba(129, 140, 248, 0.5)",
    speedA: "5.2s",
    speedB: "7.2s",
    speedC: "9.5s",
    pulse: "2.6s",
    morph: "5.8s",
    label: "Code Forge",
  },
  pdf: {
    core: "radial-gradient(circle at 30% 26%, #fef08a, #f59e0b 45%, #b45309 78%, #451a03)",
    glow: "0 0 44px rgba(245,158,11,0.52), inset 0 0 22px rgba(255,255,255,0.38)",
    ringA: "rgba(251, 191, 36, 0.8)",
    ringB: "rgba(253, 224, 71, 0.62)",
    ringC: "rgba(217, 119, 6, 0.45)",
    speedA: "9s",
    speedB: "12s",
    speedC: "15s",
    pulse: "3.8s",
    morph: "7.5s",
    label: "PDF Foundry",
  },
  ppt: {
    core: "radial-gradient(circle at 30% 28%, #fed7aa, #f97316 42%, #e11d48 76%, #4c0519)",
    glow: "0 0 46px rgba(249,115,22,0.54), inset 0 0 22px rgba(255,255,255,0.35)",
    ringA: "rgba(251, 146, 60, 0.86)",
    ringB: "rgba(251, 113, 133, 0.68)",
    ringC: "rgba(254, 215, 170, 0.48)",
    speedA: "6.4s",
    speedB: "8.8s",
    speedC: "11.5s",
    pulse: "3.2s",
    morph: "6.2s",
    label: "Slide Studio",
  },
  vision: {
    core: "radial-gradient(circle at 30% 28%, #f5d0fe, #d946ef 42%, #4f46e5 74%, #1e1b4b)",
    glow: "0 0 50px rgba(217,70,239,0.55), 0 0 22px rgba(99,102,241,0.35), inset 0 0 24px rgba(255,255,255,0.4)",
    ringA: "rgba(232, 121, 249, 0.88)",
    ringB: "rgba(129, 140, 248, 0.72)",
    ringC: "rgba(167, 139, 250, 0.56)",
    speedA: "4.8s",
    speedB: "6.8s",
    speedC: "8.8s",
    pulse: "2.8s",
    morph: "5.2s",
    label: "Flux Vision",
  },
  rag: {
    core: "radial-gradient(circle at 30% 28%, #bae6fd, #3b82f6 42%, #7c3aed 78%, #1e1b4b)",
    glow: "0 0 46px rgba(59,130,246,0.48), 0 0 24px rgba(124,58,237,0.42), inset 0 0 22px rgba(255,255,255,0.34)",
    ringA: "rgba(56, 189, 248, 0.8)",
    ringB: "rgba(139, 92, 246, 0.72)",
    ringC: "rgba(196, 181, 253, 0.45)",
    speedA: "7.2s",
    speedB: "9.8s",
    speedC: "13s",
    pulse: "3.9s",
    morph: "6.8s",
    label: "RAG Nexus",
  },
};

const SIZE_MAP = {
  sm: { box: "h-16 w-16", core: "h-10 w-10", ring: "border-[1.5px]" },
  md: { box: "h-24 w-24", core: "h-14 w-14", ring: "border-2" },
  lg: { box: "h-32 w-32", core: "h-20 w-20", ring: "border-2" },
};

export default function AgentOrb({ agent = "auto", size = "md", showLabel = false }) {
  const preset = ORB_PRESETS[agent] || ORB_PRESETS.auto;
  const dims = SIZE_MAP[size] || SIZE_MAP.md;

  return (
    <div className="flex flex-col items-center gap-2 select-none">
      <div
        className={`orb-stage relative flex items-center justify-center ${dims.box}`}
        style={{
          "--orb-speed-a": preset.speedA,
          "--orb-speed-b": preset.speedB,
          "--orb-speed-c": preset.speedC,
          "--orb-pulse": preset.pulse,
          "--orb-morph-speed": preset.morph,
        }}
      >
        <div
          className={`orb-ring animate-orb-spin-a ${dims.ring}`}
          style={{ borderColor: preset.ringA }}
        />
        <div
          className={`orb-ring animate-orb-spin-b ${dims.ring}`}
          style={{ borderColor: preset.ringB }}
        />
        <div
          className={`orb-ring animate-orb-spin-c ${dims.ring}`}
          style={{ borderColor: preset.ringC }}
        />
        <div
          className={`animate-orb-breathe relative rounded-full transition-all duration-500 ${dims.core}`}
          style={{
            background: preset.core,
            boxShadow: preset.glow,
          }}
        >
          <div className="absolute top-[16%] left-[20%] h-[28%] w-[34%] rounded-full bg-white/45 blur-[2px]" />
        </div>
      </div>
      {showLabel && (
        <span className="rounded-full border border-[var(--glass-border)] bg-white/50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-slate-600 dark:bg-white/5 dark:text-slate-300">
          {preset.label}
        </span>
      )}
    </div>
  );
}
