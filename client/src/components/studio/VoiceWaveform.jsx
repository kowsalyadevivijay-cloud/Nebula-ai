import { useEffect, useRef, useState } from "react";

export default function VoiceWaveform({ active }) {
  const canvasRef = useRef(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    if (!active) return undefined;

    let animId = 0;
    let stream = null;
    let audioCtx = null;
    let analyser = null;
    let cancelled = false;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setFallback(true);
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 32;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return;

        function draw() {
          if (cancelled) return;
          analyser.getByteFrequencyData(data);
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          const bars = 10;
          const gap = 3;
          const barW = (w - gap * (bars - 1)) / bars;
          for (let i = 0; i < bars; i += 1) {
            const val = (data[i] || 10) / 255;
            const barH = Math.max(4, val * h);
            const y = (h - barH) / 2;
            ctx.fillStyle = val > 0.6 ? "#f43f5e" : "#38bdf8";
            ctx.fillRect(i * (barW + gap), y, barW, barH);
          }

          animId = requestAnimationFrame(draw);
        }
        draw();
      } catch {
        setFallback(true);
      }
    }

    start();

    return () => {
      cancelled = true;
      cancelAnimationFrame(animId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      if (audioCtx && audioCtx.state !== "closed") {
        audioCtx.close().catch(() => {});
      }
    };
  }, [active]);

  if (!active) return null;

  if (fallback) {
    return (
      <div className="mb-2.5 flex items-center gap-0.5 pr-1" aria-label="Listening">
        {[0, 120, 240, 360].map((delay) => (
          <span
            key={delay}
            style={{ animationDelay: `${delay}ms` }}
            className="animate-voice-bar h-4 w-1 rounded-full bg-rose-500"
          />
        ))}
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={58}
      height={24}
      aria-label="Live microphone waveform"
      className="mb-1.5 mr-1 shrink-0"
    />
  );
}
