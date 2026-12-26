import { useRef, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Sparkles,
  MessageCircle,
  Globe,
  Code2,
  FileText,
  Presentation,
  ImageIcon,
  BookOpen,
  Paperclip,
  Mic,
  MicOff,
  SendHorizontal,
  Loader2,
  Square,
  X,
} from "lucide-react";
import {
  setSelectedAgent,
  setNotice,
  setVoiceLang,
  setReplyLanguage,
  detachDoc,
} from "../../store/slices/uiSlice";
import VibeSelector from "./VibeSelector";
import VoiceWaveform from "../studio/VoiceWaveform";
import { playTick } from "../../utils/sound";

const AGENTS = [
  { id: "auto", label: "Auto", icon: Sparkles },
  { id: "chat", label: "Chat", icon: MessageCircle },
  { id: "search", label: "Search", icon: Globe },
  { id: "coding", label: "Coding", icon: Code2 },
  { id: "pdf", label: "PDF", icon: FileText },
  { id: "ppt", label: "PPT", icon: Presentation },
  { id: "vision", label: "Image", icon: ImageIcon },
  { id: "rag", label: "Docs", icon: BookOpen },
];

const VIBE_STYLES = {
  concise: {
    ring: "focus-within:border-sky-500/60 focus-within:ring-sky-500/20 shadow-blue-950/15",
    placeholder: "Ask anything — I'll keep it crisp and direct...",
  },
  deep: {
    ring: "focus-within:border-sky-500/60 focus-within:ring-sky-500/20 shadow-sky-950/20",
    placeholder: "Ask a complex question for a structured deep dive...",
  },
  eli5: {
    ring: "focus-within:border-amber-400/60 focus-within:ring-amber-400/20 shadow-amber-950/15",
    placeholder: "What tricky topic should I explain simply?",
  },
  creative: {
    ring: "focus-within:border-fuchsia-500/60 focus-within:ring-fuchsia-500/20 shadow-fuchsia-950/20",
    placeholder: "Pitch a wild story, concept, or brainstorm...",
  },
  codemaster: {
    ring: "focus-within:border-violet-500/60 focus-within:ring-violet-500/20 shadow-violet-950/20",
    placeholder: "Paste code, trace a bug, or architect a feature...",
  },
  roast: {
    ring: "focus-within:border-rose-500/60 focus-within:ring-rose-500/20 shadow-rose-950/20",
    placeholder: "Drop your idea or code for a sharp, honest roast...",
  },
};

const AGENT_PLACEHOLDERS = {
  auto: "Ask me anything in English, Tanglish, or Tamil...",
  chat: "Chat naturally — I'm here to help you step by step!",
  search: "Ask about anything recent — I'll check live sources for you!",
  coding: "Describe an app or paste tricky code — I'll help you build or fix it!",
  pdf: "Tell me the topic, number of pages & language — I'll build it neatly!",
  ppt: "Give me your topic & idea — I'll sketch crisp slides for you!",
  vision: "Describe what you're imagining — I'll bring it to life!",
  rag: "Ask a question about your uploaded notes or PDF!",
};

const STUDIO_HINTS = {
  pdf: "PDF Studio • Ask for exact pages (e.g., “10 page 12th exam questions”) — I'll build it cleanly!",
  ppt: "Slide Studio • Turn any idea into a 16:9 presentation with speaker notes",
  vision: "Image Studio • Describe a scene, vibe, or style and I'll render it",
};

export default function ChatInput({ value, onChange, onSend, onStop, onFilePicked, streaming = false }) {
  const dispatch = useDispatch();
  const { selectedAgent, soundEnabled, vibe, voiceLang, replyLanguage, activeDocs } =
    useSelector((state) => state.ui);
  const vibeStyle = VIBE_STYLES[vibe] || VIBE_STYLES.friendly || VIBE_STYLES.concise;
  const sending = useSelector((state) => state.messages.sending);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const [listening, setListening] = useState(false);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [value]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (value.trim() && !sending) {
        onSend();
      }
    }
  }

  function handleVoiceToggle() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      dispatch(
        setNotice("Speech recognition is not supported in this browser. Try Chrome or Edge.")
      );
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = voiceLang || "en-US";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    const baseText = value;
    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = (evt) => {
      setListening(false);
      const msg =
        evt?.error === "not-allowed"
          ? "Microphone permission denied. Allow mic access in browser settings."
          : "Could not capture voice input. Please try again.";
      dispatch(setNotice(msg));
    };
    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0]?.transcript || "";
      }
      const next = transcript.trim();
      if (next) {
        onChange(baseText ? `${baseText} ${next}` : next);
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (file) {
      onFilePicked?.(file);
    }
    e.target.value = "";
  }

  return (
    <div className="shrink-0 px-3 pt-2 pb-4 sm:px-4">
      <div className="mx-auto w-full max-w-3xl space-y-2">
        <div className="pill-rail-mask flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5">
          {AGENTS.map((agent) => {
            const Icon = agent.icon;
            const active = selectedAgent === agent.id;
            return (
              <button
                key={agent.id}
                type="button"
                onClick={() => {
                  playTick(soundEnabled);
                  dispatch(setSelectedAgent(agent.id));
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "border-sky-500/50 bg-gradient-to-r from-blue-500/20 to-violet-500/20 text-sky-700 dark:text-sky-300"
                    : "border-[var(--glass-border)] bg-white/40 text-slate-600 hover:border-sky-500/30 hover:text-sky-600 dark:bg-white/5 dark:text-slate-400 dark:hover:text-sky-300"
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{agent.label}</span>
              </button>
            );
          })}
        </div>

        <VibeSelector />

        {STUDIO_HINTS[selectedAgent] && (
          <div className="flex items-center gap-2 rounded-xl border border-sky-500/20 bg-sky-500/8 px-3 py-1.5 text-[11px] text-sky-700 dark:text-sky-300">
            <Sparkles className="h-3 w-3 shrink-0" />
            <span className="truncate">{STUDIO_HINTS[selectedAgent]}</span>
          </div>
        )}

        {activeDocs.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {activeDocs.map((docName) => (
              <span
                key={docName}
                className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/35 bg-violet-500/12 px-2.5 py-0.5 text-[11px] font-medium text-violet-700 dark:text-violet-300"
              >
                <BookOpen className="h-3 w-3" />
                <span className="max-w-[180px] truncate">{docName}</span>
                <button
                  type="button"
                  onClick={() => dispatch(detachDoc(docName))}
                  aria-label={`Detach ${docName}`}
                  className="hover:text-rose-500"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <div
          className={`glass-strong flex items-end gap-2 rounded-2xl border p-2 shadow-lg transition-all duration-300 focus-within:ring-2 ${vibeStyle.ring}`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Attach PDF or TXT document"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-[var(--surface-hover)] hover:text-sky-500 dark:text-slate-400"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <div className="flex min-w-0 flex-1 items-end gap-2">
            <textarea
              ref={textareaRef}
              rows={1}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                listening
                  ? "Listening — speak naturally..."
                  : AGENT_PLACEHOLDERS[selectedAgent] || vibeStyle.placeholder
              }
              className="max-h-40 min-h-[36px] flex-1 resize-none bg-transparent py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            {listening && <VoiceWaveform active={listening} />}
          </div>

          <select
            value={replyLanguage}
            onChange={(e) => dispatch(setReplyLanguage(e.target.value))}
            aria-label="Reply language"
            title="Choose the language Nebula AI replies in"
            className="hidden h-8 rounded-lg border border-[var(--glass-border)] bg-transparent px-1.5 text-[10px] font-semibold text-sky-500 focus:outline-none sm:block"
          >
            <option value="auto" className="bg-slate-900 text-white">Auto</option>
            <option value="en" className="bg-slate-900 text-white">EN</option>
            <option value="tanglish" className="bg-slate-900 text-white">Tanglish</option>
            <option value="ta" className="bg-slate-900 text-white">தமிழ்</option>
          </select>

          <select
            value={voiceLang}
            onChange={(e) => dispatch(setVoiceLang(e.target.value))}
            aria-label="Voice language"
            className="hidden h-8 rounded-lg border border-[var(--glass-border)] bg-transparent px-1.5 font-mono text-[10px] font-semibold text-slate-500 focus:outline-none sm:block dark:text-slate-400"
          >
            <option value="en-US" className="bg-slate-900 text-white">EN-US</option>
            <option value="en-IN" className="bg-slate-900 text-white">EN-IN</option>
            <option value="ta-IN" className="bg-slate-900 text-white">TA-IN</option>
          </select>

          <button
            type="button"
            onClick={handleVoiceToggle}
            title={listening ? "Stop voice input" : "Start voice input"}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
              listening
                ? "animate-pulse bg-rose-500/20 text-rose-500 ring-2 ring-rose-500/60"
                : "text-slate-500 hover:bg-[var(--surface-hover)] hover:text-sky-500 dark:text-slate-400"
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          {streaming ? (
            <button
              type="button"
              onClick={onStop}
              title="Stop generating"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/90 text-white shadow-md shadow-rose-500/25 transition hover:bg-rose-500"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSend}
              disabled={!value.trim() || sending}
              title="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 via-sky-500 to-violet-600 text-white shadow-md shadow-blue-500/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <SendHorizontal className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        <p className="text-center text-[10px] text-slate-400 dark:text-slate-500">
          Enter to send • Shift+Enter new line • Ctrl+K Commands • ? Shortcuts
        </p>
      </div>
    </div>
  );
}
