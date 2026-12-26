import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";

const COLORS = ["#38bdf8", "#3b82f6", "#8b5cf6", "#a855f7", "#60a5fa", "#f472b6", "#fbbf24"];

export default function ConfettiCanvas() {
  const nonce = useSelector((state) => state.ui.confettiNonce);
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!nonce) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;

    const particles = Array.from({ length: 110 }, () => ({
      x: width * 0.5 + (Math.random() - 0.5) * 140,
      y: height * 0.35 + (Math.random() - 0.5) * 40,
      vx: (Math.random() - 0.5) * 12,
      vy: Math.random() * -11 - 3,
      size: Math.random() * 6 + 4,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.25,
      life: 1,
    }));

    let animId = 0;

    function tick() {
      ctx.clearRect(0, 0, width, height);
      let alive = false;

      for (const p of particles) {
        if (p.life <= 0) continue;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.26;
        p.vx *= 0.99;
        p.rotation += p.vRot;
        p.life -= 0.013;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }

      if (alive) {
        animId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    }

    tick();

    return () => {
      cancelAnimationFrame(animId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [nonce]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[70] h-full w-full"
    />
  );
}
