import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { X, BookOpen, FileText, Trash2, MessageSquarePlus, Loader2 } from "lucide-react";
import { ragApi } from "../../services/api";
import {
  setDocsOpen,
  setDocsCount,
  attachDoc,
  detachDoc,
  setSelectedAgent,
  setNotice,
} from "../../store/slices/uiSlice";

export default function DocsManagerModal() {
  const dispatch = useDispatch();
  const docsOpen = useSelector((state) => state.ui.docsOpen);
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [confirmName, setConfirmName] = useState("");
  const [deletingName, setDeletingName] = useState("");

  useEffect(() => {
    if (!docsOpen) return;
    function onKeyDown(e) {
      if (e.key === "Escape") dispatch(setDocsOpen(false));
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [docsOpen, dispatch]);

  useEffect(() => {
    if (!docsOpen) return;
    let active = true;
    setLoading(true);
    ragApi
      .getDocuments()
      .then(({ data }) => {
        const list = data.documents || [];
        if (active) {
          setDocs(list);
          dispatch(setDocsCount(list.length));
        }
      })
      .catch(() => {
        if (active) setDocs([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [docsOpen, dispatch]);

  if (!docsOpen) return null;

  async function handleDelete(fileName) {
    setDeletingName(fileName);
    try {
      await ragApi.deleteDocument(fileName);
      const next = docs.filter((d) => d.fileName !== fileName);
      setDocs(next);
      dispatch(setDocsCount(next.length));
      dispatch(detachDoc(fileName));
      dispatch(setNotice(`Deleted "${fileName}" from Docs Nexus.`));
    } catch (err) {
      dispatch(setNotice(err.response?.data?.message || "Could not delete document."));
    } finally {
      setDeletingName("");
      setConfirmName("");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
      onClick={() => dispatch(setDocsOpen(false))}
    >
      <div
        className="glass-strong animate-float-up relative max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-3xl border p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500/25 to-violet-500/25 text-sky-500">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Docs Nexus Library
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Attach uploaded PDF, TXT, or MD files to ground answers
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => dispatch(setDocsOpen(false))}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-[var(--surface-hover)] hover:text-rose-500"
            aria-label="Close docs manager"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-sky-500" />
              <span>Loading documents...</span>
            </div>
          ) : docs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--glass-border)] py-10 text-center text-xs text-slate-500">
              No documents indexed yet. Use the paperclip or drag &amp; drop a file into chat.
            </div>
          ) : (
            <div className="space-y-2.5">
              {docs.map((doc) => (
                <div
                  key={doc.fileName}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--glass-border)] bg-white/40 p-3 dark:bg-white/5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-sky-500" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {doc.fileName}
                      </p>
                      <div className="mt-0.5 flex flex-wrap gap-1.5 text-[10px] text-slate-500">
                        <span>{doc.chunkCount} chunks</span>
                        <span>• {doc.wordCount} words</span>
                        {doc.embedded && (
                          <span className="text-sky-500">• Vector ready</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        dispatch(attachDoc(doc.fileName));
                        dispatch(setSelectedAgent("rag"));
                        dispatch(setDocsOpen(false));
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-600 hover:bg-sky-500/25 dark:text-sky-300"
                    >
                      <MessageSquarePlus className="h-3 w-3" />
                      <span>Ask</span>
                    </button>

                    {confirmName === doc.fileName ? (
                      <button
                        type="button"
                        disabled={deletingName === doc.fileName}
                        onClick={() => handleDelete(doc.fileName)}
                        className="rounded-lg bg-rose-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-600 disabled:opacity-60"
                      >
                        {deletingName === doc.fileName ? "..." : "Confirm"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmName(doc.fileName)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                        title="Delete document"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
