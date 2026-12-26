import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";

const STAR_COUNT = 120;

export default function NebulaCanvas() {
  const canvasRef = useRef(null);
  const theme = useSelector((state) => state.ui.theme);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let paused = document.hidden;
    const isMobile = width < 768;
    const starCount = isMobile ? Math.floor(STAR_COUNT / 2) : STAR_COUNT;
    const mouse = { x: -9999, y: -9999, active: false };
    const isDark = theme === "dark";

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();

    const stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: Math.random() * 1.6 + 0.6,
      alpha: Math.random() * 0.65 + 0.25,
      hue: Math.random() > 0.45 ? 199 : 258,
      twinkle: Math.random() * Math.PI * 2,
    }));

    const orbs = [
      { x: width * 0.18, y: height * 0.22, r: 280, color: isDark ? "rgba(56,189,248,0.10)" : "rgba(59,130,246,0.08)", vx: 0.15, vy: 0.1 },
      { x: width * 0.82, y: height * 0.72, r: 320, color: isDark ? "rgba(139,92,246,0.12)" : "rgba(124,58,237,0.07)", vx: -0.12, vy: -0.09 },
      { x: width * 0.55, y: height * 0.35, r: 230, color: isDark ? "rgba(59,130,246,0.07)" : "rgba(14,165,233,0.06)", vx: 0.08, vy: -0.11 },
    ];

    function handleMove(e) {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    }

    function handleLeave() {
      mouse.active = false;
    }

    function handleVisibility() {
      paused = document.hidden;
      if (!paused && !animId) {
        animId = requestAnimationFrame(draw);
      }
    }

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerleave", handleLeave);
    document.addEventListener("visibilitychange", handleVisibility);

    function draw() {
      if (paused) {
        animId = 0;
        return;
      }
      ctx.clearRect(0, 0, width, height);

      for (const orb of orbs) {
        orb.x += orb.vx;
        orb.y += orb.vy;
        if (orb.x < -orb.r || orb.x > width + orb.r) orb.vx *= -1;
        if (orb.y < -orb.r || orb.y > height + orb.r) orb.vy *= -1;

        const grad = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.r);
        grad.addColorStop(0, orb.color);
        grad.addColorStop(1, "transparent");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const s of stars) {
        s.twinkle += 0.02;
        if (mouse.active) {
          const dx = mouse.x - s.x;
          const dy = mouse.y - s.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < 170) {
            const force = (170 - dist) / 170;
            const push = dist < 58 ? -0.22 : 0.07;
            s.vx += (dx / dist) * force * push;
            s.vy += (dy / dist) * force * push;
          }
        }

        s.vx *= 0.985;
        s.vy *= 0.985;
        if (Math.hypot(s.vx, s.vy) < 0.14) {
          s.vx += (Math.random() - 0.5) * 0.04;
          s.vy += (Math.random() - 0.5) * 0.04;
        }

        s.x += s.vx;
        s.y += s.vy;

        if (s.x < -4) s.x = width + 4;
        if (s.x > width + 4) s.x = -4;
        if (s.y < -4) s.y = height + 4;
        if (s.y > height + 4) s.y = -4;

        const opacity = s.alpha * (0.65 + Math.sin(s.twinkle) * 0.35);
        ctx.fillStyle = isDark
          ? `hsla(${s.hue}, 82%, 72%, ${opacity})`
          : `hsla(${s.hue}, 70%, 34%, ${opacity * 0.45})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = requestAnimationFrame(draw);
    }

    draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerleave", handleLeave);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
