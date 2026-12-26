import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { PrismLight as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import javascript from "react-syntax-highlighter/dist/esm/languages/prism/javascript";
import jsx from "react-syntax-highlighter/dist/esm/languages/prism/jsx";
import typescript from "react-syntax-highlighter/dist/esm/languages/prism/typescript";
import python from "react-syntax-highlighter/dist/esm/languages/prism/python";
import markup from "react-syntax-highlighter/dist/esm/languages/prism/markup";
import css from "react-syntax-highlighter/dist/esm/languages/prism/css";
import json from "react-syntax-highlighter/dist/esm/languages/prism/json";
import bash from "react-syntax-highlighter/dist/esm/languages/prism/bash";
import sql from "react-syntax-highlighter/dist/esm/languages/prism/sql";
import markdown from "react-syntax-highlighter/dist/esm/languages/prism/markdown";

SyntaxHighlighter.registerLanguage("javascript", javascript);
SyntaxHighlighter.registerLanguage("js", javascript);
SyntaxHighlighter.registerLanguage("jsx", jsx);
SyntaxHighlighter.registerLanguage("typescript", typescript);
SyntaxHighlighter.registerLanguage("ts", typescript);
SyntaxHighlighter.registerLanguage("python", python);
SyntaxHighlighter.registerLanguage("py", python);
SyntaxHighlighter.registerLanguage("html", markup);
SyntaxHighlighter.registerLanguage("markup", markup);
SyntaxHighlighter.registerLanguage("css", css);
SyntaxHighlighter.registerLanguage("json", json);
SyntaxHighlighter.registerLanguage("bash", bash);
SyntaxHighlighter.registerLanguage("sh", bash);
SyntaxHighlighter.registerLanguage("sql", sql);
SyntaxHighlighter.registerLanguage("markdown", markdown);
SyntaxHighlighter.registerLanguage("md", markdown);
import {
  Copy,
  Check,
  FileText,
  Presentation,
  Download,
  ExternalLink,
  Sparkles,
  Volume2,
  Pause,
  Square,
  RotateCcw,
  ThumbsUp,
  ThumbsDown,
  Globe,
  Clock,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  GitBranch,
  GitFork,
  Share2,
} from "lucide-react";
import {
  setLightboxImage,
  setActiveArtifact,
  openMindMap,
  openShareModal,
  setReadSpeed,
  pushToast,
} from "../../store/slices/uiSlice";
import WarRoomCard from "../studio/WarRoomCard";
import FlashcardsWidget from "../studio/FlashcardsWidget";

function prefersReducedMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function CodeBlock({ className, children, ...props }) {
  const dispatch = useDispatch();
  const readSpeed = useSelector((state) => state.ui.readSpeed || 1);
  const [copied, setCopied] = useState(false);
  const match = /language-(\w+)/.exec(className || "");
  const language = (match ? match[1] : "").toLowerCase();
  const code = String(children).replace(/\n$/, "");
  const isBlock = Boolean(match || code.includes("\n"));
  const lineCount = code.split("\n").length;
  const canPreview = ["html", "markup", "svg"].includes(language);

  if (!isBlock) {
    return (
      <code
        className="rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[0.85em] font-medium text-violet-700 dark:text-violet-300"
        {...props}
      >
        {children}
      </code>
    );
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures.
    }
  }

  function handlePreview() {
    dispatch(
      setActiveArtifact({
        id: `snippet-${Date.now()}`,
        type: "code",
        title: "Code Snippet Preview",
        files: [{ name: "index.html", language: "html", content: code }],
      })
    );
  }

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-white/10 bg-[#1a1f1e]">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-black/35 px-3.5 py-2 text-xs text-slate-300">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-sky-400">
            {language || "text"}
          </span>
          <span className="tabular-nums text-[10px] text-slate-500">
            {lineCount} {lineCount === 1 ? "line" : "lines"}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {canPreview && (
            <button
              type="button"
              onClick={handlePreview}
              className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-300 transition hover:bg-sky-500/20"
            >
              Preview
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-sky-400" />
                <span className="text-sky-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <SyntaxHighlighter
          language={language || "text"}
          style={oneDark}
          customStyle={{
            margin: 0,
            padding: "1rem",
            background: "transparent",
            fontSize: "0.84rem",
          }}
        >
          {code}
        </SyntaxHighlighter>
      </div>
    </div>
  );
}

function ExpirationChip({ expiresAt }) {
  const [label, setLabel] = useState("");

  useEffect(() => {
    if (!expiresAt) return;
    function update() {
      const diff = new Date(expiresAt).getTime() - Date.now();
      if (diff <= 0) {
        setLabel("Expired");
        return;
      }
      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setLabel(`${mins}:${String(secs).padStart(2, "0")} left`);
    }
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  if (!label) return null;

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
      <Clock className="h-2.5 w-2.5" />
      {label}
    </span>
  );
}

function formatBytes(bytes) {
  if (!bytes || typeof bytes !== "number") return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const COVER_SWATCHES = {
  emerald: "from-slate-950 via-violet-900 to-sky-700 border-sky-500/40",
  obsidian: "from-slate-950 via-slate-900 to-violet-800 border-sky-500/40",
  ocean: "from-slate-950 via-sky-900 to-cyan-700 border-sky-500/40",
  midnight: "from-slate-950 via-blue-950 to-cyan-800 border-cyan-500/40",
  editorial: "from-zinc-950 via-stone-900 to-amber-800 border-amber-500/40",
  minimal: "from-slate-100 via-white to-sky-50 border-sky-500/30 text-slate-900",
  clean: "from-slate-100 via-white to-sky-50 border-sky-500/30 text-slate-900",
};

function FileStudioCard({ fileDownload }) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [showOutline, setShowOutline] = useState(false);
  const [showNotes, setShowNotes] = useState(false);

  const isPpt = fileDownload.fileType === "ppt";
  const preview = fileDownload.preview || null;
  const swatch = COVER_SWATCHES[preview?.theme] || COVER_SWATCHES.emerald;
  const isLightCover = preview?.theme === "minimal" || preview?.theme === "clean";
  const slides = isPpt && Array.isArray(preview?.slides) ? preview.slides : [];
  const sections = !isPpt && Array.isArray(preview?.sections) ? preview.sections : [];
  const activeSlide = slides[slideIdx] || null;
  const sizeLabel = formatBytes(fileDownload.bytes);

  return (
    <div className="glass-panel max-w-lg overflow-hidden rounded-2xl border shadow-lg">
      <div
        className={`relative flex items-center justify-between gap-3 border-b bg-gradient-to-br p-4 ${swatch} ${
          isLightCover ? "text-slate-900" : "text-white"
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
            {isPpt ? (
              <Presentation className="h-5 w-5" />
            ) : (
              <FileText className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">
              {preview?.title || fileDownload.fileName || "Document"}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] opacity-85">
              <span className="uppercase">{fileDownload.fileType || "file"}</span>
              {isPpt && preview?.slideCount && <span>• {preview.slideCount} slides</span>}
              {!isPpt && preview?.pageCount > 0 && (
                <span>• {preview.pageCount} {preview.pageCount === 1 ? "page" : "pages"}</span>
              )}
              {!isPpt && preview?.sectionCount > 0 && (
                <span>• {preview.sectionCount} sections</span>
              )}
              {sizeLabel && <span>• {sizeLabel}</span>}
              <ExpirationChip expiresAt={fileDownload.expiresAt} />
            </div>
          </div>
        </div>

        <a
          href={fileDownload.url}
          target="_blank"
          rel="noreferrer"
          download={fileDownload.fileName}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-md transition hover:brightness-110"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Save</span>
        </a>
      </div>

      {slides.length > 0 && activeSlide && (
        <div className="p-3.5">
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="rounded-full bg-sky-500/12 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-sky-600 dark:text-sky-400">
              {activeSlide.layout}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setSlideIdx((i) => (i - 1 + slides.length) % slides.length);
                  setShowNotes(false);
                }}
                className="flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--glass-border)] hover:border-sky-500/40"
                aria-label="Previous slide"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[42px] text-center font-mono text-[10px]">
                {slideIdx + 1} / {slides.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSlideIdx((i) => (i + 1) % slides.length);
                  setShowNotes(false);
                }}
                className="flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--glass-border)] hover:border-sky-500/40"
                aria-label="Next slide"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-2.5 rounded-xl border border-[var(--glass-border)] bg-white/40 p-3 dark:bg-white/5">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              {activeSlide.title}
            </p>
            {activeSlide.bullets?.length > 0 && (
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-slate-600 dark:text-slate-300">
                {activeSlide.bullets.map((b, idx) => (
                  <li key={`${idx}-${b}`}>{b}</li>
                ))}
              </ul>
            )}
            {activeSlide.speakerNotes && (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => setShowNotes((prev) => !prev)}
                  className="text-[10px] font-medium text-sky-600 hover:underline dark:text-sky-400"
                >
                  {showNotes ? "Hide speaker notes" : "Show speaker notes"}
                </button>
                {showNotes && (
                  <p className="mt-1 text-[11px] italic text-slate-500 dark:text-slate-400">
                    {activeSlide.speakerNotes}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {sections.length > 0 && (
        <div className="px-4 py-2.5">
          <button
            type="button"
            onClick={() => setShowOutline((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 hover:underline dark:text-sky-400"
          >
            {showOutline ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
            <span>{showOutline ? "Hide report outline" : "Preview report outline"}</span>
          </button>
          {showOutline && (
            <ol className="mt-2 list-decimal space-y-1 pl-4 text-[11px] text-slate-600 dark:text-slate-300">
              {sections.map((sec) => (
                <li key={sec}>{sec}</li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

function formatDuration(meta) {
  if (typeof meta?.durationMs === "number") {
    return `${(meta.durationMs / 1000).toFixed(1)}s`;
  }
  return meta?.latency || "";
}

function capitalize(word) {
  if (!word) return "";
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function MessageBubble({
  message,
  isLatestAssistant = false,
  onSuggest,
  onRegenerate,
  onRevealTick,
  onFork,
}) {
  const dispatch = useDispatch();
  const readSpeed = useSelector((state) => state.ui.readSpeed || 1);
  const [hiddenImages, setHiddenImages] = useState({});
  const [loadedImages, setLoadedImages] = useState({});
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [reaction, setReaction] = useState(null);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [voices, setVoices] = useState([]);
  const [voiceName, setVoiceName] = useState("");
  const [traceOpen, setTraceOpen] = useState(false);

  const isUser = message.role === "user";
  const fullContent = message.content || "";
  const shouldAnimate = Boolean(!isUser && message.animate && !prefersReducedMotion());

  const tokens = useMemo(() => {
    if (!shouldAnimate) return [];
    return fullContent.match(/\S+\s*|\s+/g) || [fullContent];
  }, [shouldAnimate, fullContent]);

  const [revealedCount, setRevealedCount] = useState(() =>
    shouldAnimate ? 0 : Number.MAX_SAFE_INTEGER
  );
  const [skipped, setSkipped] = useState(!shouldAnimate);
  const revealedTextRef = useRef("");

  useEffect(() => {
    if (!shouldAnimate || skipped) {
      return;
    }

    let rafId = 0;
    let lastTime = 0;
    let index = 0;
    const stepSize = tokens.length > 220 ? 5 : tokens.length > 90 ? 3 : 2;
    const intervalMs = 22;

    function tick(now) {
      if (!lastTime) lastTime = now;
      if (now - lastTime >= intervalMs) {
        lastTime = now;
        index = Math.min(tokens.length, index + stepSize);
        setRevealedCount(index);
        onRevealTick?.();
        if (index >= tokens.length) {
          setSkipped(true);
          return;
        }
      }
      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [shouldAnimate, skipped, tokens.length, onRevealTick]);

  const isRevealing =
    Boolean(message.streaming) ||
    (shouldAnimate && !skipped && revealedCount < tokens.length);
  const displayedContent =
    shouldAnimate && !skipped && revealedCount < tokens.length
      ? tokens.slice(0, revealedCount).join("")
      : fullContent;
  revealedTextRef.current = displayedContent;

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    function loadVoices() {
      const list = window.speechSynthesis.getVoices() || [];
      setVoices(list.slice(0, 6));
      if (list[0] && !voiceName) {
        setVoiceName(list[0].name);
      }
    }
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [voiceName]);

  const images = Array.isArray(message.images)
    ? message.images.filter((url) => url && !hiddenImages[url])
    : [];
  const sources = Array.isArray(message.sources) ? message.sources : [];
  const ragSources = Array.isArray(message.ragSources) ? message.ragSources : [];
  const fileDownload = message.fileDownload;
  const meta = message.meta || null;
  const followUps =
    Array.isArray(message.followUps) && message.followUps.length > 0
      ? message.followUps.slice(0, 4)
      : ["Explain simpler", "Tanglish-la sollu", "Turn into a PDF", "Quiz me on this"];

  async function handleCopyMessage() {
    try {
      await navigator.clipboard.writeText(fullContent);
      setCopiedMsg(true);
      dispatch(pushToast({ type: "success", message: "Copied — go paste it!" }));
      setTimeout(() => setCopiedMsg(false), 1600);
    } catch {
      // Ignore clipboard failures.
    }
  }

  function handleSpeak() {
    if (!("speechSynthesis" in window)) return;
    if (speaking && !paused) {
      window.speechSynthesis.pause();
      setPaused(true);
      return;
    }
    if (speaking && paused) {
      window.speechSynthesis.resume();
      setPaused(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(fullContent);
    utterance.rate = readSpeed;
    const chosen = voices.find((v) => v.name === voiceName);
    if (chosen) utterance.voice = chosen;
    utterance.onend = () => {
      setSpeaking(false);
      setPaused(false);
    };
    utterance.onerror = () => {
      setSpeaking(false);
      setPaused(false);
    };
    setSpeaking(true);
    setPaused(false);
    window.speechSynthesis.speak(utterance);
  }

  function handleStopSpeech() {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setPaused(false);
  }

  if (isUser) {
    return (
      <div className="animate-slide-user flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-gradient-to-br from-blue-600 to-violet-600 px-4 py-2.5 text-sm leading-relaxed text-white shadow-md shadow-blue-500/20 sm:max-w-[75%]">
          <p className="break-words whitespace-pre-wrap">{fullContent}</p>
        </div>
      </div>
    );
  }

  const routeText =
    meta?.routedFrom && meta.routedFrom !== message.agentUsed
      ? `${capitalize(meta.routedFrom)} → ${capitalize(message.agentUsed || "chat")}`
      : capitalize(message.agentUsed || "chat");
  const modelText = meta?.model || "Groq";
  const creditsText = `${meta?.credits ?? 1} cr`;
  const durationText = formatDuration(meta);
  const memText =
    typeof meta?.memoryCount === "number" ? `${meta.memoryCount} mem` : "";

  return (
    <div className="animate-float-up flex items-start gap-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500/20 to-violet-500/20 text-sky-600 ring-1 ring-sky-500/30 dark:text-sky-400">
        <Sparkles className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center rounded-full border border-sky-500/25 bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-semibold capitalize text-sky-600 dark:text-sky-300">
            {message.agentUsed || "Nebula"}
          </span>
          <button
            type="button"
            onClick={() => setTraceOpen((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--glass-border)] px-2 py-0.5 text-[10px] font-medium text-slate-400 transition hover:border-sky-500/35 hover:text-sky-400"
          >
            <span>Details</span>
            {traceOpen ? (
              <ChevronUp className="h-2.5 w-2.5" />
            ) : (
              <ChevronDown className="h-2.5 w-2.5" />
            )}
          </button>

          {isRevealing && (
            <button
              type="button"
              onClick={() => setSkipped(true)}
              className="rounded-full border border-[var(--glass-border)] bg-white/50 px-2 py-0.5 text-[10px] font-medium text-slate-600 transition hover:border-sky-500/40 hover:text-sky-500 dark:bg-white/5 dark:text-slate-300"
            >
              Show full reply
            </button>
          )}
        </div>

        {traceOpen && (
          <div className="glass-panel flex flex-wrap gap-x-4 gap-y-1 rounded-xl border px-3 py-2 font-mono text-[10px] text-slate-600 dark:text-slate-300">
            <span>route: {routeText}</span>
            <span>model: {modelText}</span>
            <span>credits: {creditsText}</span>
            {durationText && <span>latency: {durationText}</span>}
            {memText && <span>memory: {memText}</span>}
            {meta?.tone && <span>vibe: {meta.tone}</span>}
          </div>
        )}

        <div className="prose-nebula min-w-0 overflow-hidden rounded-2xl rounded-tl-sm border border-[var(--glass-border)] bg-white/85 px-4 py-3.5 text-slate-800 dark:bg-[#111536]/92 dark:text-slate-100">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              pre: ({ children }) => <>{children}</>,
              h1: ({ children }) => (
                <h1 className="mt-4 mb-2 text-xl font-bold text-slate-900 first:mt-0 dark:text-white">
                  {children}
                </h1>
              ),
              h2: ({ children }) => (
                <h2 className="mt-4 mb-2 text-lg font-semibold text-slate-900 first:mt-0 dark:text-white">
                  {children}
                </h2>
              ),
              h3: ({ children }) => (
                <h3 className="mt-3 mb-1.5 text-base font-semibold text-slate-900 first:mt-0 dark:text-white">
                  {children}
                </h3>
              ),
              p: ({ children }) => (
                <p className="mb-3 break-words whitespace-pre-wrap leading-relaxed last:mb-0">
                  {children}
                </p>
              ),
              ul: ({ children }) => (
                <ul className="mb-3 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>
              ),
              ol: ({ children }) => (
                <ol className="mb-3 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>
              ),
              li: ({ children }) => <li className="leading-relaxed">{children}</li>,
              a: ({ href, children }) => (
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 break-all font-medium text-violet-600 underline decoration-violet-500/40 underline-offset-2 transition hover:text-sky-500 dark:text-violet-400"
                >
                  <span>{children}</span>
                  <ExternalLink className="inline h-3 w-3 shrink-0" />
                </a>
              ),
              blockquote: ({ children }) => (
                <blockquote className="my-3 border-l-2 border-sky-500 pl-3 text-slate-600 italic dark:text-slate-300">
                  {children}
                </blockquote>
              ),
              table: ({ children }) => (
                <div className="my-3 overflow-x-auto rounded-xl border border-[var(--glass-border)]">
                  <table className="min-w-full divide-y divide-[var(--glass-border)] text-left text-xs sm:text-sm">
                    {children}
                  </table>
                </div>
              ),
              thead: ({ children }) => (
                <thead className="bg-sky-500/10 text-slate-900 dark:text-white">
                  {children}
                </thead>
              ),
              th: ({ children }) => <th className="px-3 py-2 font-semibold">{children}</th>,
              td: ({ children }) => (
                <td className="border-t border-[var(--glass-border)] px-3 py-2">{children}</td>
              ),
              code: CodeBlock,
            }}
          >
            {displayedContent}
          </ReactMarkdown>
          {isRevealing && (
            <span
              aria-hidden="true"
              className="animate-caret ml-0.5 inline-block h-4 w-1.5 rounded-sm bg-sky-400 align-middle"
            />
          )}
        </div>

        {message.creativeMeta?.kind === "debate" && (
          <WarRoomCard debateData={message.creativeMeta.debateData} />
        )}

        {message.creativeMeta?.kind === "flashcards" && (
          <FlashcardsWidget
            cards={message.creativeMeta.cards}
            title={message.creativeMeta.title}
          />
        )}

        {message.artifact?.files?.length > 0 && (
          <button
            type="button"
            onClick={() => dispatch(setActiveArtifact(message.artifact))}
            className="glass-panel inline-flex items-center gap-2 rounded-xl border border-sky-500/35 px-3 py-2 text-xs font-semibold text-sky-700 transition hover:bg-sky-500/12 dark:text-sky-300"
          >
            <span>Open Artifact: {message.artifact.title || "Live Sandbox"}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}

        {sources.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {sources.map((src, idx) => (
              <a
                key={`${src.url}-${idx}`}
                href={src.url}
                target="_blank"
                rel="noreferrer"
                className="glass-panel inline-flex max-w-[240px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs text-slate-700 transition hover:border-sky-500/50 hover:text-sky-600 dark:text-slate-200 dark:hover:text-sky-300"
              >
                <Globe className="h-3.5 w-3.5 shrink-0 text-sky-500" />
                <span className="truncate">{src.title || src.url}</span>
              </a>
            ))}
          </div>
        )}

        {ragSources.length > 0 && (
          <div className="space-y-1.5">
            <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-violet-500">
              <BookOpen className="h-3 w-3" />
              <span>Cited Passages ({ragSources.length})</span>
            </p>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {ragSources.map((src, idx) => (
                <details
                  key={`${src.fileName}-${src.chunkIndex}-${idx}`}
                  className="rounded-xl border border-violet-500/25 bg-violet-500/8 px-3 py-2 text-[11px] text-slate-700 dark:text-slate-200"
                >
                  <summary className="flex cursor-pointer items-center justify-between gap-2 font-medium">
                    <span className="truncate">
                      {src.fileName} • #{src.chunkIndex}
                    </span>
                    <span className="shrink-0 rounded-full bg-violet-500/20 px-1.5 py-0.5 font-mono text-[9px] text-violet-600 dark:text-violet-300">
                      {src.pageHint ? `p.${src.pageHint}` : `score ${src.score}`}
                    </span>
                  </summary>
                  <p className="mt-1.5 border-t border-violet-500/15 pt-1.5 text-[11px] italic text-slate-600 dark:text-slate-300">
                    &ldquo;{src.snippet}&rdquo;
                  </p>
                </details>
              ))}
            </div>
          </div>
        )}

        {fileDownload?.url && <FileStudioCard fileDownload={fileDownload} />}

        {images.length > 0 && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:max-w-xl">
            {images.map((url) => (
              <div
                key={url}
                className={`group relative overflow-hidden rounded-xl border border-[var(--glass-border)] bg-slate-900/20 ${
                  !loadedImages[url] ? "animate-shimmer" : ""
                }`}
              >
                <img
                  src={url}
                  alt="Generated or search preview"
                  loading="lazy"
                  className="h-48 w-full cursor-zoom-in object-cover transition duration-300 group-hover:scale-[1.02]"
                  onLoad={() => setLoadedImages((prev) => ({ ...prev, [url]: true }))}
                  onClick={() => dispatch(setLightboxImage(url))}
                  onError={() => setHiddenImages((prev) => ({ ...prev, [url]: true }))}
                />
                <a
                  href={url}
                  download
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-2 bottom-2 flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900/75 text-white opacity-90 transition hover:bg-blue-600"
                  title="Download image"
                >
                  <Download className="h-3.5 w-3.5" />
                </a>
              </div>
            ))}
          </div>
        )}

        {!isRevealing && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5 text-slate-400">
            <button
              type="button"
              onClick={handleCopyMessage}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] transition hover:bg-[var(--surface-hover)] hover:text-sky-500"
              title="Copy message"
            >
              {copiedMsg ? (
                <Check className="h-3 w-3 text-sky-500" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              <span>{copiedMsg ? "Copied" : "Copy"}</span>
            </button>

            <button
              type="button"
              onClick={handleSpeak}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] transition hover:bg-[var(--surface-hover)] hover:text-sky-500"
              title={speaking && !paused ? "Pause speech" : "Speak response"}
            >
              {speaking && !paused ? (
                <Pause className="h-3 w-3 text-sky-500" />
              ) : (
                <Volume2 className="h-3 w-3" />
              )}
              <span>{speaking ? (paused ? "Resume" : "Pause") : "Listen"}</span>
            </button>

            {speaking && (
              <button
                type="button"
                onClick={handleStopSpeech}
                className="rounded-lg p-1 hover:bg-rose-500/10 hover:text-rose-500"
                title="Stop speech"
              >
                <Square className="h-3 w-3" />
              </button>
            )}

            <button
              type="button"
              onClick={() => dispatch(setReadSpeed(readSpeed === 1 ? 0.85 : 1))}
              title="Toggle calm reading speed"
              className="tabular-nums rounded-md border border-[var(--glass-border)] px-1.5 py-0.5 font-mono text-[10px] text-slate-400 hover:border-sky-500/40 hover:text-sky-400"
            >
              {readSpeed === 0.85 ? "0.85x" : "1x"}
            </button>

            {voices.length > 1 && (
              <select
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value)}
                aria-label="Speech voice"
                className="max-w-[110px] rounded-md bg-transparent px-1 py-0.5 text-[10px] text-slate-400 focus:outline-none"
              >
                {voices.map((v) => (
                  <option key={v.name} value={v.name} className="bg-slate-900 text-white">
                    {v.name}
                  </option>
                ))}
              </select>
            )}

            {onRegenerate && (
              <button
                type="button"
                onClick={() => onRegenerate(message)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] transition hover:bg-[var(--surface-hover)] hover:text-sky-500"
                title="Regenerate"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Retry</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                dispatch(
                  openMindMap({
                    title: message.agentUsed || "Mind Map",
                    text: fullContent,
                  })
                )
              }
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] transition hover:bg-[var(--surface-hover)] hover:text-sky-500"
              title="Visualize as Mind Map"
              aria-label="Visualize as Mind Map"
            >
              <GitFork className="h-3 w-3" />
              <span>Map</span>
            </button>

            <button
              type="button"
              onClick={() =>
                dispatch(
                  openShareModal({
                    agent: message.agentUsed || "chat",
                    prompt: message.meta?.prompt || "Nebula AI Response",
                    excerpt: fullContent,
                    meta: `${modelText} • ${creditsText}${durationText ? ` • ${durationText}` : ""}`,
                  })
                )
              }
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] transition hover:bg-[var(--surface-hover)] hover:text-sky-500"
              title="Share snapshot card"
              aria-label="Share snapshot card"
            >
              <Share2 className="h-3 w-3" />
              <span>Share</span>
            </button>

            {onFork && (
              <button
                type="button"
                onClick={() => onFork(message)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] transition hover:bg-[var(--surface-hover)] hover:text-violet-400"
                title="Fork conversation from here"
                aria-label="Fork conversation branch"
              >
                <GitBranch className="h-3 w-3" />
                <span>Fork</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setReaction((r) => (r === "up" ? null : "up"))}
              className={`rounded-lg p-1 transition hover:bg-[var(--surface-hover)] ${
                reaction === "up" ? "text-sky-500" : "hover:text-sky-500"
              }`}
              title="Helpful"
            >
              <ThumbsUp className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setReaction((r) => (r === "down" ? null : "down"))}
              className={`rounded-lg p-1 transition hover:bg-[var(--surface-hover)] ${
                reaction === "down" ? "text-rose-500" : "hover:text-rose-500"
              }`}
              title="Needs improvement"
            >
              <ThumbsDown className="h-3 w-3" />
            </button>
          </div>
        )}

        {!isRevealing && isLatestAssistant && onSuggest && followUps.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {followUps.map((step, idx) => (
              <button
                key={step}
                type="button"
                style={{ animationDelay: `${idx * 60}ms` }}
                onClick={() => onSuggest(step)}
                className="animate-chip-in inline-flex items-center gap-1 rounded-full border border-sky-500/25 bg-sky-500/8 px-3 py-1 text-[11px] font-medium text-sky-700 transition hover:border-sky-500/50 hover:bg-sky-500/15 dark:text-sky-300"
              >
                <Sparkles className="h-2.5 w-2.5" />
                <span>{step}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(MessageBubble);
