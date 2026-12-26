import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { X, Info } from "lucide-react";
import Navbar from "../layout/Navbar";
import MessageList from "./MessageList";
import ChatInput from "./ChatInput";
import { agentApi, chatApi, ragApi, formatApiError } from "../../services/api";
import { updateCredits } from "../../store/slices/userSlice";
import {
  addConversation,
  updateConversationTitle,
  touchConversation,
} from "../../store/slices/conversationSlice";
import {
  addMessage,
  patchMessage,
  setMessages,
  setSending,
  setMessagesError,
} from "../../store/slices/messageSlice";
import {
  setSelectedAgent,
  setNotice,
  recordExplorerAction,
  setDragOverlayVisible,
  setActiveArtifact,
  attachDoc,
  setDocsCount,
  setServerStatus,
  setColdStartVisible,
  pushToast,
} from "../../store/slices/uiSlice";
import { playSend, playComplete } from "../../utils/sound";

const API_BASE = (import.meta.env.VITE_SERVER_URL || "http://localhost:8000").replace(
  /\/+$/,
  ""
);

function parseSseChunk(rawBlock) {
  const lines = rawBlock.split("\n");
  let event = "message";
  let dataStr = "";
  for (const line of lines) {
    if (line.startsWith("event:")) {
      event = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataStr += line.slice(5).trim();
    }
  }
  if (!dataStr) return null;
  try {
    return { event, data: JSON.parse(dataStr) };
  } catch {
    return null;
  }
}

export default function ChatArea({ onSelectConversation, stagedPrompt, onClearStagedPrompt }) {
  const dispatch = useDispatch();
  const [prompt, setPrompt] = useState("");
  const [failedRequest, setFailedRequest] = useState(null);
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef(null);

  useEffect(() => {
    if (!stagedPrompt?.text) return;
    setPrompt(stagedPrompt.text);
    if (stagedPrompt.agent) {
      dispatch(setSelectedAgent(stagedPrompt.agent));
    }
    onClearStagedPrompt?.();
  }, [stagedPrompt, dispatch, onClearStagedPrompt]);

  const { items: conversations, activeId } = useSelector((state) => state.conversations);
  const { items: messages, error: messageError } = useSelector((state) => state.messages);
  const {
    selectedAgent,
    notice,
    vibe,
    replyLanguage,
    soundEnabled,
    activeDocs,
  } = useSelector((state) => state.ui);

  function handlePickPrompt(suggestedPrompt, agent) {
    setPrompt(suggestedPrompt);
    if (agent) {
      dispatch(setSelectedAgent(agent));
    }
  }

  function handleStop() {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    dispatch(setSending(false));
    dispatch(pushToast({ type: "info", message: "No worries — stopped right away." }));
  }

  async function handleFilePicked(file) {
    const lower = (file?.name || "").toLowerCase();
    const valid =
      file &&
      (file.type === "application/pdf" ||
        file.type === "text/plain" ||
        file.type === "text/markdown" ||
        lower.endsWith(".pdf") ||
        lower.endsWith(".txt") ||
        lower.endsWith(".md"));

    if (!valid) {
      dispatch(setNotice("Only PDF, TXT, and MD files are supported for Docs Nexus."));
      return;
    }

    dispatch(setNotice(`Reading "${file.name}" -> chunking passages -> indexing memory...`));
    try {
      const { data } = await ragApi.upload(file);
      dispatch(attachDoc(data.fileName));
      dispatch(setSelectedAgent("rag"));
      dispatch(recordExplorerAction({ agent: "rag" }));
      ragApi
        .getDocuments()
        .then((res) => dispatch(setDocsCount((res.data.documents || []).length)))
        .catch(() => {});
      dispatch(
        setNotice(
          `Indexed "${data.fileName}" (${data.chunkCount} chunks, ${data.wordCount} words). Ready for grounded Q&A!`
        )
      );
    } catch (err) {
      dispatch(
        setNotice(err.response?.data?.message || `Failed to upload "${file.name}".`)
      );
    }
  }

  async function runNonStreaming(trimmed, currentConversationId, agentOverride) {
    const { data } = await agentApi.chat({
      prompt: trimmed,
      conversationId: currentConversationId,
      selectedAgent: agentOverride || selectedAgent,
      tone: vibe,
      replyLanguage,
      activeDocs,
    });

    const scopedArtifact = data.artifact?.files?.length
      ? {
          ...data.artifact,
          id: data.artifact.id || `art-${Date.now()}`,
          conversationId: currentConversationId,
        }
      : null;

    dispatch(
      addMessage({
        ...(data.message || {}),
        _id: data.message?._id || `asst-${Date.now()}`,
        conversationId: currentConversationId,
        role: "assistant",
        content: data.reply || data.message?.content || "",
        agentUsed: data.agentUsed || "chat",
        sources: data.sources || [],
        ragSources: data.ragSources || [],
        images: data.images || [],
        artifact: scopedArtifact,
        fileDownload: data.fileDownload || null,
        followUps: data.followUps || [],
        meta: {
          model: data.modelUsed,
          credits: data.creditsUsed,
          durationMs: data.durationMs,
          memoryCount: data.memoryCount,
          routedFrom: data.routedFrom,
          tone: vibe,
        },
        animate: true,
      })
    );

    if (scopedArtifact) {
      dispatch(setActiveArtifact(scopedArtifact));
    }

    dispatch(touchConversation(currentConversationId));
    if (typeof data.credits === "number") {
      dispatch(
        updateCredits({
          credits: data.credits,
          delta: data.creditsUsed > 0 ? -data.creditsUsed : 0,
        })
      );
    }
    if (data.creditsUsed > 0) {
      dispatch(recordExplorerAction({ agent: data.agentUsed || "chat" }));
    }
  }

  async function handleSend(overridePrompt, options = {}) {
    const trimmed = (typeof overridePrompt === "string" ? overridePrompt : prompt).trim();
    if (!trimmed) return;

    const skipUserAppend = Boolean(options.skipUserAppend);
    setFailedRequest(null);
    if (typeof overridePrompt !== "string") {
      setPrompt("");
    }
    playSend(soundEnabled);
    dispatch(setSending(true));

    let currentConversationId = options.conversationId || activeId;
    let currentConversation = conversations.find((item) => item._id === currentConversationId);

    if (!skipUserAppend) {
      dispatch(
        addMessage({
          _id: `user-${Date.now()}`,
          conversationId: currentConversationId || "pending",
          role: "user",
          content: trimmed,
          agentUsed: selectedAgent,
          createdAt: new Date().toISOString(),
        })
      );
    }

    const coldTimer = setTimeout(() => {
      dispatch(setColdStartVisible(true));
    }, 4000);

    try {
      if (!currentConversationId) {
        const title = trimmed.slice(0, 40);
        const { data } = await chatApi.createConversation(title);
        currentConversation = data.conversation;
        currentConversationId = data.conversation._id;
        dispatch(addConversation(data.conversation));
      } else if (!currentConversation?.title || currentConversation.title === "New Chat") {
        const title = trimmed.slice(0, 40);
        await chatApi.updateConversation(currentConversationId, title);
        dispatch(updateConversationTitle({ conversationId: currentConversationId, title }));
      }

      const canTryStream =
        selectedAgent === "auto" ||
        selectedAgent === "chat" ||
        selectedAgent === "search" ||
        selectedAgent === "rag";

      if (!canTryStream) {
        await runNonStreaming(trimmed, currentConversationId);
        playComplete(soundEnabled);
        dispatch(setSending(false));
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      let timedOut = false;
      const streamTimeout = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 25000);

      let response;
      try {
        response = await fetch(`${API_BASE}/api/agent/stream`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            prompt: trimmed,
            conversationId: currentConversationId,
            selectedAgent,
            tone: vibe,
            replyLanguage,
            activeDocs,
          }),
        });
      } catch (fetchErr) {
        clearTimeout(streamTimeout);
        dispatch(setServerStatus(timedOut ? "degraded" : "offline"));
        if (timedOut) {
          throw new Error("Request timed out (>25s) — check Groq status or retry.");
        }
        throw fetchErr;
      }
      clearTimeout(streamTimeout);
      dispatch(setServerStatus("online"));

      const contentType = response.headers.get("content-type") || "";
      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(
          errJson.error || errJson.message || `Request failed (${response.status})`
        );
      }

      if (contentType.includes("application/json")) {
        const json = await response.json();
        if (json.streamable === false) {
          await runNonStreaming(trimmed, currentConversationId, json.resolvedAgent);
          playComplete(soundEnabled);
          dispatch(setSending(false));
          return;
        }
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      const streamMsgId = `stream-${Date.now()}`;
      let createdBubble = false;
      let buffer = "";
      let accumulated = "";
      let rafId = 0;

      const scheduleFlush = () => {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          dispatch(
            patchMessage({
              id: streamMsgId,
              patch: { content: accumulated },
            })
          );
        });
      };

      setStreaming(true);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() || "";

        for (const block of parts) {
          const parsed = parseSseChunk(block);
          if (!parsed) continue;
          const { event, data } = parsed;

          if (event === "meta") {
            clearTimeout(coldTimer);
            dispatch(setColdStartVisible(false));
            createdBubble = true;
            dispatch(setSending(false));
            dispatch(
              addMessage({
                _id: streamMsgId,
                conversationId: currentConversationId,
                role: "assistant",
                content: "",
                agentUsed: data.agentUsed || "chat",
                sources: data.sources || [],
                ragSources: data.ragSources || [],
                images: data.images || [],
                streaming: true,
                meta: {
                  model: data.modelUsed,
                  memoryCount: data.memoryCount,
                  routedFrom: data.routedFrom,
                  tone: vibe,
                },
              })
            );
          } else if (event === "delta" && data.text) {
            if (!createdBubble) {
              createdBubble = true;
              dispatch(setSending(false));
              dispatch(
                addMessage({
                  _id: streamMsgId,
                  conversationId: currentConversationId,
                  role: "assistant",
                  content: "",
                  agentUsed: "chat",
                  streaming: true,
                })
              );
            }
            accumulated += data.text;
            scheduleFlush();
          } else if (event === "done") {
            if (rafId) {
              cancelAnimationFrame(rafId);
              rafId = 0;
            }
            dispatch(
              patchMessage({
                id: streamMsgId,
                patch: {
                  content: data.reply || accumulated,
                  agentUsed: data.agentUsed || "chat",
                  sources: data.sources || [],
                  ragSources: data.ragSources || [],
                  images: data.images || [],
                  followUps: data.followUps || [],
                  streaming: false,
                  meta: {
                    model: data.modelUsed,
                    credits: data.creditsUsed,
                    durationMs: data.durationMs,
                    memoryCount: data.memoryCount,
                    routedFrom: data.routedFrom,
                    tone: vibe,
                  },
                },
              })
            );
            dispatch(touchConversation(currentConversationId));
            if (typeof data.credits === "number") {
              dispatch(
                updateCredits({
                  credits: data.credits,
                  delta: data.creditsUsed > 0 ? -data.creditsUsed : 0,
                })
              );
            }
            if (data.creditsUsed > 0) {
              dispatch(recordExplorerAction({ agent: data.agentUsed || "chat" }));
            }
            playComplete(soundEnabled);
          } else if (event === "error") {
            throw new Error(data.error || "Streaming failed. Please retry.");
          }
        }
      }

      if (createdBubble) {
        dispatch(patchMessage({ id: streamMsgId, patch: { streaming: false } }));
      }
      setStreaming(false);
      abortRef.current = null;
      dispatch(setSending(false));
    } catch (err) {
      if (err?.name === "AbortError") {
        setStreaming(false);
        abortRef.current = null;
        dispatch(setSending(false));
        dispatch(setColdStartVisible(false));
        return;
      }
      const apiMsg = formatApiError(
        err,
        "Could not reach Nebula AI backend. Please retry."
      );
      setFailedRequest({
        prompt: trimmed,
        conversationId: currentConversationId,
        error: apiMsg,
      });
      setStreaming(false);
      abortRef.current = null;
      dispatch(setMessagesError(null));
      dispatch(setSending(false));
    } finally {
      clearTimeout(coldTimer);
      setStreaming(false);
      abortRef.current = null;
      dispatch(setSending(false));
      dispatch(setColdStartVisible(false));
    }
  }

  function handleRegenerate(assistantMsg) {
    const idx = messages.findIndex((m) => m._id === assistantMsg._id);
    if (idx <= 0) return;
    for (let i = idx - 1; i >= 0; i -= 1) {
      if (messages[i].role === "user") {
        handleSend(messages[i].content);
        break;
      }
    }
  }

  async function handleFork(msg) {
    if (!activeId || !msg?._id || String(msg._id).startsWith("temp-") || String(msg._id).startsWith("stream-")) {
      dispatch(pushToast({ type: "info", message: "Wait for message to save before forking." }));
      return;
    }
    try {
      const { data } = await chatApi.forkConversation(activeId, msg._id, "Branch");
      dispatch(addConversation(data.conversation));
      dispatch(setMessages(data.messages || []));
      dispatch(recordExplorerAction({ agent: "branch", bonusXp: 15 }));
      dispatch(pushToast({ type: "success", message: "Created a parallel conversation branch (+15 XP)." }));
    } catch (err) {
      dispatch(pushToast({ type: "error", message: formatApiError(err, "Could not fork conversation.") }));
    }
  }

  function handleDragOver(e) {
    e.preventDefault();
    dispatch(setDragOverlayVisible(true));
  }

  function handleDragLeave(e) {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    dispatch(setDragOverlayVisible(false));
  }

  function handleDrop(e) {
    e.preventDefault();
    dispatch(setDragOverlayVisible(false));
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      handleFilePicked(file);
    }
  }

  return (
    <main
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden"
    >
      <Navbar onSelectConversation={onSelectConversation} />

      {(notice || messageError) && (
        <div className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2 text-xs text-sky-700 dark:text-sky-300">
          <div className="flex min-w-0 items-center gap-2">
            <Info className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{notice || messageError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              dispatch(setNotice(null));
              dispatch(setMessagesError(null));
            }}
            className="shrink-0 rounded p-0.5 hover:bg-sky-500/20"
            aria-label="Dismiss notice"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <MessageList
        onPickPrompt={handlePickPrompt}
        onRegenerate={handleRegenerate}
        onFork={handleFork}
        failedRequest={failedRequest}
        onRetryFailed={() =>
          failedRequest &&
          handleSend(failedRequest.prompt, {
            skipUserAppend: true,
            conversationId: failedRequest.conversationId,
          })
        }
      />
      <ChatInput
        value={prompt}
        onChange={setPrompt}
        onSend={() => handleSend()}
        onStop={handleStop}
        streaming={streaming}
        onFilePicked={handleFilePicked}
      />
    </main>
  );
}
