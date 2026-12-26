import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";

export default function CustomCursor() {
  const { cursorGlow, reducedMotion } = useSelector((state) => state.ui);
  const auraRef = useRef(null);

  useEffect(() => {
    if (!cursorGlow || reducedMotion) return;
    if (typeof window === "undefined" || !window.matchMedia) return;
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduce) return;

    const el = auraRef.current;
    if (!el) return;

    let rafId = 0;
    let targetX = -400;
    let targetY = -400;

    function onMove(e) {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          el.style.transform = `translate3d(${targetX - 160}px, ${targetY - 160}px, 0)`;
          el.style.opacity = "1";
        });
      }
    }

    function onLeave() {
      el.style.opacity = "0";
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, [cursorGlow, reducedMotion]);

  if (!cursorGlow || reducedMotion) return null;

  return (
    <div
      ref={auraRef}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[1] h-80 w-80 rounded-full opacity-0 transition-opacity duration-300"
      style={{
        background:
          "radial-gradient(circle, rgba(56,189,248,0.10) 0%, rgba(139,92,246,0.05) 42%, transparent 72%)",
        willChange: "transform",
      }}
    />
  );
}
