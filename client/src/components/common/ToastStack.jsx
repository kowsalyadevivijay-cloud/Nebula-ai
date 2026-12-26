import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { dismissToast } from "../../store/slices/uiSlice";

function ToastItem({ toast }) {
  const dispatch = useDispatch();

  useEffect(() => {
    const timer = setTimeout(() => {
      dispatch(dismissToast(toast.id));
    }, 3800);
    return () => clearTimeout(timer);
  }, [toast.id, dispatch]);

  const isError = toast.type === "error";
  const isSuccess = toast.type === "success";
  const Icon = isError ? AlertCircle : isSuccess ? CheckCircle2 : Info;

  return (
    <div
      className={`glass-strong animate-float-up relative w-72 overflow-hidden rounded-2xl border p-3 shadow-2xl ${
        isError
          ? "border-rose-500/40 text-rose-200"
          : isSuccess
            ? "border-sky-500/40 text-sky-100"
            : "border-[var(--glass-border)] text-slate-800 dark:text-slate-100"
      }`}
    >
      <div className="flex items-start gap-2.5 text-xs">
        <Icon
          className={`mt-0.5 h-4 w-4 shrink-0 ${
            isError ? "text-rose-400" : isSuccess ? "text-sky-400" : "text-violet-400"
          }`}
        />
        <span className="min-w-0 flex-1 leading-relaxed">{toast.message}</span>
        <button
          type="button"
          onClick={() => dispatch(dismissToast(toast.id))}
          aria-label="Dismiss notification"
          className="text-slate-400 hover:text-rose-400"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div
        className={`animate-toast-drain absolute right-0 bottom-0 left-0 h-0.5 ${
          isError ? "bg-rose-500" : "bg-blue-600"
        }`}
      />
    </div>
  );
}

export default function ToastStack() {
  const toasts = useSelector((state) => state.ui.toasts);
  if (!toasts?.length) return null;

  return (
    <div className="fixed right-4 bottom-4 z-[68] flex flex-col gap-2">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
