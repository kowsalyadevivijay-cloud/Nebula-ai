import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { X, Download, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";
import { setLightboxImage } from "../../store/slices/uiSlice";

export default function Lightbox() {
  const dispatch = useDispatch();
  const imageUrl = useSelector((state) => state.ui.lightboxImage);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });

  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [imageUrl]);

  useEffect(() => {
    if (!imageUrl) return;
    function onKeyDown(e) {
      if (e.key === "Escape") dispatch(setLightboxImage(null));
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [imageUrl, dispatch]);

  if (!imageUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
      onClick={() => dispatch(setLightboxImage(null))}
    >
      <div
        className="fixed top-4 right-4 z-20 flex items-center gap-2 rounded-full border border-white/10 bg-slate-900/80 px-2 py-1.5 backdrop-blur-md"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
          className="flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-white/10"
          title="Zoom out"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <span className="min-w-[44px] text-center font-mono text-xs text-slate-200">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
          className="flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-white/10"
          title="Zoom in"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(1);
            setOffset({ x: 0, y: 0 });
          }}
          className="flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-white/10"
          title="Reset view"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <a
          href={imageUrl}
          download
          target="_blank"
          rel="noreferrer"
          className="flex h-8 w-8 items-center justify-center rounded-full text-sky-400 hover:bg-sky-500/20"
          title="Download image"
        >
          <Download className="h-4 w-4" />
        </a>
        <button
          type="button"
          onClick={() => dispatch(setLightboxImage(null))}
          className="flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-rose-600"
          title="Close preview"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div
        className={`relative max-h-[90vh] max-w-5xl overflow-hidden rounded-2xl ${
          zoom > 1 ? "cursor-grab active:cursor-grabbing" : ""
        }`}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          if (zoom <= 1) return;
          setDragging(true);
          setOrigin({ x: e.clientX - offset.x, y: e.clientY - offset.y });
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          setOffset({ x: e.clientX - origin.x, y: e.clientY - origin.y });
        }}
        onPointerUp={() => setDragging(false)}
        onPointerLeave={() => setDragging(false)}
      >
        <img
          src={imageUrl}
          alt="Full preview"
          draggable={false}
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
          }}
          className="max-h-[88vh] max-w-full rounded-2xl border border-white/10 object-contain shadow-2xl transition-transform duration-100"
        />
      </div>
    </div>
  );
}
