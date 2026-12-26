import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { X, Download, Copy, Check } from "lucide-react";
import { closeShareModal, pushToast } from "../../store/slices/uiSlice";

const THEMES = {
  obsidian: {
    label: "Cosmic Nebula",
    bg1: "#070818",
    bg2: "#1b1547",
    accent: "#38bdf8",
    accent2: "#8b5cf6",
    text: "#f1f5ff",
    muted: "#9ba8cf",
    card: "rgba(19, 24, 58, 0.85)",
  },
  crimson: {
    label: "Crimson Noir",
    bg1: "#090608",
    bg2: "#240e16",
    accent: "#f43f5e",
    accent2: "#fb7185",
    text: "#f8fafc",
    muted: "#fda4af",
    card: "rgba(24, 12, 16, 0.85)",
  },
  daylight: {
    label: "Clean Daylight",
    bg1: "#f3f7ff",
    bg2: "#e0f2fe",
    accent: "#2563eb",
    accent2: "#7c3aed",
    text: "#0f172a",
    muted: "#475569",
    card: "rgba(255, 255, 255, 0.94)",
  },
};

function stripMarkdown(md) {
  return String(md || "")
    .replace(/```[\s\S]*?```/g, "[code snippet]")
    .replace(/[#*_`>~]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function wrapText(ctx, text, maxWidth, maxLines) {
  const words = text.split(" ");
  const lines = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  if (lines.length > 0 && words.join(" ").length > lines.join(" ").length) {
    lines[lines.length - 1] = `${lines[lines.length - 1].slice(0, -3)}…`;
  }
  return lines;
}

export default function ShareCardModal() {
  const dispatch = useDispatch();
  const { shareModalOpen, shareSource } = useSelector((state) => state.ui);
  const canvasRef = useRef(null);
  const [themeKey, setThemeKey] = useState("obsidian");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!shareModalOpen) return;
    function onKey(e) {
      if (e.key === "Escape") dispatch(closeShareModal());
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shareModalOpen, dispatch]);

  useEffect(() => {
    if (!shareModalOpen || !shareSource || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const t = THEMES[themeKey] || THEMES.obsidian;
    const W = 1200;
    const H = 675;
    canvas.width = W;
    canvas.height = H;

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, t.bg1);
    bg.addColorStop(1, t.bg2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const topBar = ctx.createLinearGradient(0, 0, W, 0);
    topBar.addColorStop(0, t.accent);
    topBar.addColorStop(1, t.accent2 || t.accent);
    ctx.fillStyle = topBar;
    ctx.fillRect(0, 0, W, 8);

    ctx.strokeStyle = themeKey === "daylight" ? "rgba(15,23,42,0.05)" : "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }

    ctx.fillStyle = t.card;
    ctx.strokeStyle = t.accent + "55";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(64, 56, W - 128, H - 112, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = t.accent;
    ctx.font = "bold 28px 'Plus Jakarta Sans', Inter, sans-serif";
    ctx.fillText("Nebula AI", 112, 126);

    ctx.fillStyle = t.muted;
    ctx.font = "600 18px 'JetBrains Mono', monospace";
    const agentBadge = String(shareSource.agent || "CHAT").toUpperCase();
    ctx.fillText(agentBadge, W - 112 - ctx.measureText(agentBadge).width, 126);

    const promptText = stripMarkdown(shareSource.prompt || "AI Snapshot");
    ctx.fillStyle = t.muted;
    ctx.font = "500 21px Inter, sans-serif";
    const pLines = wrapText(ctx, `“${promptText}”`, W - 224, 2);
    pLines.forEach((line, i) => ctx.fillText(line, 112, 188 + i * 30));

    const excerpt = stripMarkdown(shareSource.excerpt || "");
    ctx.fillStyle = t.text;
    ctx.font = "500 27px Inter, sans-serif";
    const bodyLines = wrapText(ctx, excerpt, W - 224, 6);
    bodyLines.forEach((line, i) => ctx.fillText(line, 112, 282 + i * 42));

    ctx.fillStyle = t.muted;
    ctx.font = "500 17px 'JetBrains Mono', monospace";
    ctx.fillText(shareSource.meta || "Multi-Agent Workspace", 112, H - 102);

    const dateText = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    ctx.fillText(dateText, W - 112 - ctx.measureText(dateText).width, H - 102);
  }, [shareModalOpen, shareSource, themeKey]);

  if (!shareModalOpen || !shareSource) return null;

  function handleDownload() {
    canvasRef.current?.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "nebula-ai-snapshot.png";
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  async function handleCopy() {
    try {
      const blob = await new Promise((resolve) => canvasRef.current?.toBlob(resolve));
      if (!blob || !window.ClipboardItem) throw new Error("Unsupported");
      await navigator.clipboard.write([new window.ClipboardItem({ "image/png": blob })]);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
      dispatch(pushToast({ type: "success", message: "Snapshot image copied to clipboard." }));
    } catch {
      dispatch(pushToast({ type: "error", message: "Clipboard image copy blocked — use Download PNG." }));
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={() => dispatch(closeShareModal())}
    >
      <div
        className="glass-strong animate-float-up w-full max-w-3xl space-y-4 rounded-3xl border p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Share Snapshot Card
          </h2>
          <button
            type="button"
            onClick={() => dispatch(closeShareModal())}
            aria-label="Close share card"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-rose-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <canvas
          ref={canvasRef}
          className="aspect-[16/9] w-full rounded-2xl border border-white/10 shadow-xl"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(THEMES).map(([k, t]) => (
              <button
                key={k}
                type="button"
                onClick={() => setThemeKey(k)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  themeKey === k
                    ? "border-sky-500/50 bg-sky-500/15 text-sky-600 dark:text-sky-400"
                    : "border-[var(--glass-border)] text-slate-500"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--glass-border)] px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-sky-500/40 dark:text-slate-200"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-sky-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? "Copied" : "Copy Image"}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-blue-500/20 hover:brightness-110"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
