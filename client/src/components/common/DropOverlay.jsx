import { useSelector } from "react-redux";
import { UploadCloud } from "lucide-react";

export default function DropOverlay() {
  const visible = useSelector((state) => state.ui.dragOverlayVisible);
  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/55 p-6 backdrop-blur-md">
      <div className="flex max-w-md flex-col items-center rounded-3xl border-2 border-dashed border-sky-400 bg-slate-950/80 px-10 py-10 text-center text-white shadow-2xl">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-sky-500 to-violet-600 shadow-lg shadow-blue-500/40">
          <UploadCloud className="h-8 w-8" />
        </div>
        <h3 className="text-xl font-bold">Drop PDF, TXT, or MD to index in Docs Nexus</h3>
        <p className="mt-2 text-xs text-slate-300">
          Release to chunk and index your document for cited Q&amp;A.
        </p>
      </div>
    </div>
  );
}
