import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { PrismLight as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import javascript from "react-syntax-highlighter/dist/esm/languages/prism/javascript";
import markup from "react-syntax-highlighter/dist/esm/languages/prism/markup";
import css from "react-syntax-highlighter/dist/esm/languages/prism/css";
import json from "react-syntax-highlighter/dist/esm/languages/prism/json";

SyntaxHighlighter.registerLanguage("javascript", javascript);
SyntaxHighlighter.registerLanguage("js", javascript);
SyntaxHighlighter.registerLanguage("html", markup);
SyntaxHighlighter.registerLanguage("markup", markup);
SyntaxHighlighter.registerLanguage("css", css);
SyntaxHighlighter.registerLanguage("json", json);
import {
  X,
  Copy,
  Check,
  Download,
  Monitor,
  Tablet,
  Smartphone,
  RotateCw,
  RefreshCw,
  Maximize2,
  Minimize2,
  Columns2,
  Code2,
  Eye,
  History,
} from "lucide-react";
import {
  setArtifactOpen,
  selectArtifactVersion,
} from "../../store/slices/uiSlice";
import { buildCombinedHtml, downloadTextFile } from "../../utils/artifactBuilder";
import { playTick } from "../../utils/sound";

const VIEWPORTS = {
  desktop: { w: "100%", h: "100%", label: "Desktop" },
  tablet: { w: "768px", h: "620px", label: "Tablet" },
  mobile: { w: "375px", h: "660px", label: "Mobile" },
};

export default function ArtifactPanel() {
  const dispatch = useDispatch();
  const { artifactOpen, activeArtifact, artifactHistory, soundEnabled } = useSelector(
    (state) => state.ui
  );
  const activeConversationId = useSelector((state) => state.conversations.activeId);

  const scopedHistory = useMemo(() => {
    const scope = activeArtifact?.conversationId || activeConversationId || null;
    const filtered = artifactHistory.filter((v) => (v.conversationId || null) === scope);
    return filtered.length > 0 ? filtered : artifactHistory;
  }, [artifactHistory, activeArtifact?.conversationId, activeConversationId]);

  const [panelWidth, setPanelWidth] = useState(540);
  const [viewMode, setViewMode] = useState("preview");
  const [device, setDevice] = useState("desktop");
  const [landscape, setLandscape] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const draggingRef = useRef(false);

  const files = activeArtifact?.files || [];
  const activeFile = files[activeFileIdx] || files[0] || null;

  useEffect(() => {
    setActiveFileIdx(0);
  }, [activeArtifact?.id]);

  useEffect(() => {
    function onPointerMove(e) {
      if (!draggingRef.current) return;
      const next = Math.min(Math.max(window.innerWidth - e.clientX, 340), window.innerWidth - 280);
      setPanelWidth(next);
    }
    function onPointerUp() {
      draggingRef.current = false;
    }
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  const srcDoc = useMemo(() => buildCombinedHtml(files), [files]);

  if (!artifactOpen || !activeArtifact) return null;

  async function handleCopy() {
    if (!activeFile?.content) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures.
    }
  }

  const vp = VIEWPORTS[device];
  const frameWidth =
    device === "desktop" ? "100%" : landscape ? vp.h : vp.w;
  const frameHeight =
    device === "desktop" ? "100%" : landscape ? vp.w : vp.h;

  const codePane = (
    <div className="flex h-full min-h-0 flex-col bg-[#1e222a]">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-slate-900/80 px-2.5 py-2">
        <div className="flex items-center gap-1 overflow-x-auto">
          {files.map((file, idx) => (
            <button
              key={file.name}
              type="button"
              onClick={() => {
                playTick(soundEnabled);
                setActiveFileIdx(idx);
              }}
              className={`shrink-0 rounded-lg px-2.5 py-1 font-mono text-[11px] transition ${
                idx === activeFileIdx
                  ? "bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              }`}
            >
              {file.name}
            </button>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-slate-300 hover:bg-white/10"
            title="Copy file"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-sky-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
          {activeFile && (
            <button
              type="button"
              onClick={() => downloadTextFile(activeFile.name, activeFile.content)}
              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-300 hover:bg-white/10"
              title="Download file"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {activeFile && (
          <SyntaxHighlighter
            language={activeFile.language || "javascript"}
            style={oneDark}
            showLineNumbers
            customStyle={{
              margin: 0,
              padding: "1rem",
              background: "transparent",
              fontSize: "0.78rem",
            }}
          >
            {activeFile.content}
          </SyntaxHighlighter>
        )}
      </div>
    </div>
  );

  const previewPane = (
    <div className="flex h-full min-h-0 flex-col bg-slate-950/60">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--glass-border)] px-3 py-1.5">
        <div className="flex items-center gap-1">
          {[
            { id: "desktop", icon: Monitor, title: "Desktop (100%)" },
            { id: "tablet", icon: Tablet, title: "Tablet (768px)" },
            { id: "mobile", icon: Smartphone, title: "Mobile (375px)" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                title={item.title}
                onClick={() => {
                  playTick(soundEnabled);
                  setDevice(item.id);
                }}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                  device === item.id
                    ? "bg-sky-500/20 text-sky-400"
                    : "text-slate-400 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            );
          })}
          {device !== "desktop" && (
            <button
              type="button"
              title="Rotate orientation"
              onClick={() => setLandscape((prev) => !prev)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-sky-400"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              const safeName = (activeArtifact.title || "nebula-app")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "");
              downloadTextFile(`${safeName || "nebula-app"}.html`, srcDoc);
            }}
            title="Download bundled HTML"
            className="flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] text-sky-400 hover:bg-sky-500/15"
          >
            <Download className="h-3 w-3" />
            <span>HTML</span>
          </button>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            title="Reload sandbox"
            className="flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] text-slate-300 hover:bg-white/10"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Reload</span>
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-3">
        <div
          style={{ width: frameWidth, height: frameHeight, maxWidth: "100%", maxHeight: "100%" }}
          className={`overflow-hidden bg-slate-950 transition-all duration-300 ${
            device === "desktop"
              ? "rounded-xl border border-white/10"
              : "rounded-[26px] border-[6px] border-slate-700 shadow-2xl"
          }`}
        >
          <iframe
            key={`${activeArtifact.id}-${reloadKey}`}
            title={activeArtifact.title || "Live Sandbox Preview"}
            sandbox="allow-scripts"
            srcDoc={srcDoc}
            className="h-full w-full bg-slate-950"
          />
        </div>
      </div>
    </div>
  );

  return (
    <section
      style={fullscreen ? undefined : { width: `${panelWidth}px` }}
      className={`glass-strong z-30 flex flex-col border-l ${
        fullscreen
          ? "fixed inset-0 h-screen w-screen"
          : "relative hidden h-full shrink-0 md:flex"
      }`}
    >
      {!fullscreen && (
        <div
          role="separator"
          aria-orientation="vertical"
          onPointerDown={() => {
            draggingRef.current = true;
          }}
          className="absolute top-0 bottom-0 left-0 z-10 w-1.5 cursor-col-resize transition hover:bg-sky-500/60"
        />
      )}

      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--glass-border)] px-3">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-500">
            <Code2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
              {activeArtifact.title || "Artifact Workbench"}
            </p>
            {scopedHistory.length > 0 && (
              <div className="flex items-center gap-1">
                <History className="h-2.5 w-2.5 text-slate-400" />
                <select
                  value={activeArtifact.id}
                  onChange={(e) => dispatch(selectArtifactVersion(e.target.value))}
                  className="bg-transparent text-[10px] text-sky-600 focus:outline-none dark:text-sky-400"
                >
                  {scopedHistory.map((v) => (
                    <option key={v.id} value={v.id} className="bg-slate-900 text-white">
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <div className="flex rounded-lg border border-[var(--glass-border)] p-0.5">
            {[
              { id: "code", icon: Code2, title: "Code" },
              { id: "split", icon: Columns2, title: "Split view" },
              { id: "preview", icon: Eye, title: "Preview" },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  title={m.title}
                  onClick={() => {
                    playTick(soundEnabled);
                    setViewMode(m.id);
                  }}
                  className={`flex h-7 w-7 items-center justify-center rounded-md transition ${
                    viewMode === m.id
                      ? "bg-sky-500/20 text-sky-600 dark:text-sky-300"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setFullscreen((prev) => !prev)}
            title={fullscreen ? "Exit fullscreen" : "Fullscreen"}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-[var(--surface-hover)] hover:text-sky-500 dark:text-slate-400"
          >
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setFullscreen(false);
              dispatch(setArtifactOpen(false));
            }}
            title="Close workbench"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-500/10 hover:text-rose-500 dark:text-slate-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-hidden">
        {viewMode === "code" && codePane}
        {viewMode === "preview" && previewPane}
        {viewMode === "split" && (
          <div className="grid h-full grid-rows-2 divide-y divide-[var(--glass-border)]">
            <div className="min-h-0">{codePane}</div>
            <div className="min-h-0">{previewPane}</div>
          </div>
        )}
      </div>
    </section>
  );
}
