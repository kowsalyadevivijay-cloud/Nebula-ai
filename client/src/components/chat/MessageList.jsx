import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Loader2, ArrowDown, AlertCircle, RotateCcw } from "lucide-react";
import MessageBubble from "./MessageBubble";
import BentoWelcome from "./BentoWelcome";
import ThinkingPipeline from "./ThinkingPipeline";

export default function MessageList({
  onPickPrompt,
  onRegenerate,
  onFork,
  failedRequest,
  onRetryFailed,
}) {
  const { items: messages, loading, sending } = useSelector((state) => state.messages);
  const selectedAgent = useSelector((state) => state.ui.selectedAgent);
  const scrollRef = useRef(null);
  const bottomRef = useRef(null);
  const [autoScroll, setAutoScroll] = useState(true);

  const scrollToBottom = useCallback((behavior = "smooth") => {
    bottomRef.current?.scrollIntoView({ behavior });
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setAutoScroll(distanceFromBottom < 90);
  }, []);

  useEffect(() => {
    if (autoScroll) {
      scrollToBottom("smooth");
    }
  }, [messages.length, sending, failedRequest, autoScroll, scrollToBottom]);

  const handleRevealTick = useCallback(() => {
    if (autoScroll) {
      bottomRef.current?.scrollIntoView({ behavior: "auto" });
    }
  }, [autoScroll]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin text-sky-500" />
          <span>Loading conversation...</span>
        </div>
      </div>
    );
  }

  if (messages.length === 0) {
    return <BentoWelcome onPickPrompt={onPickPrompt} />;
  }

  let latestAssistantId = null;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role === "assistant") {
      latestAssistantId = messages[i]._id;
      break;
    }
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 py-6"
      >
        <div className="mx-auto w-full max-w-3xl space-y-5">
          {messages.map((msg) => (
            <MessageBubble
              key={msg._id}
              message={msg}
              isLatestAssistant={msg._id === latestAssistantId}
              onSuggest={(text) => onPickPrompt?.(text)}
              onRegenerate={onRegenerate}
              onFork={onFork}
              onRevealTick={msg._id === latestAssistantId ? handleRevealTick : undefined}
            />
          ))}

          {sending && <ThinkingPipeline agent={selectedAgent} />}

          {failedRequest && !sending && (
            <div className="animate-float-up flex items-start justify-between gap-3 rounded-2xl border border-[#f43f5e]/35 bg-[#f43f5e]/10 px-4 py-3 text-xs text-[#e11d48] backdrop-blur-md dark:text-[#fda4af]">
              <div className="flex min-w-0 items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="leading-relaxed">{failedRequest.error}</span>
              </div>
              <button
                type="button"
                onClick={onRetryFailed}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#f43f5e]/40 bg-[#f43f5e]/15 px-3 py-1.5 font-semibold text-[#e11d48] transition hover:bg-[#f43f5e]/25 dark:text-rose-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {!autoScroll && (
        <button
          type="button"
          onClick={() => {
            setAutoScroll(true);
            scrollToBottom("smooth");
          }}
          className="glass-strong animate-float-up absolute bottom-3 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-sky-500/35 px-3.5 py-1.5 text-xs font-semibold text-sky-700 shadow-lg transition hover:border-sky-500/60 dark:text-sky-300"
        >
          <ArrowDown className="h-3.5 w-3.5" />
          <span>Jump to latest</span>
        </button>
      )}
    </div>
  );
}
