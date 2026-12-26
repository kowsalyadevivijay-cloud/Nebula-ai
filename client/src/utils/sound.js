let audioCtx = null;

function getContext() {
  if (typeof window === "undefined") return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(ctx, freq, startOffset, duration, gainPeak = 0.045, type = "sine") {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + startOffset;

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playTick(enabled) {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 760, 0, 0.06, 0.025, "triangle");
}

export function playSend(enabled) {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 440, 0, 0.09, 0.035, "sine");
  playTone(ctx, 660, 0.055, 0.14, 0.038, "triangle");
}

export function playComplete(enabled) {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 523.25, 0, 0.16, 0.035, "sine");
  playTone(ctx, 659.25, 0.07, 0.18, 0.035, "sine");
  playTone(ctx, 783.99, 0.14, 0.28, 0.04, "triangle");
}

export function playFanfare(enabled) {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 523.25, 0, 0.14, 0.04, "triangle");
  playTone(ctx, 659.25, 0.08, 0.16, 0.042, "triangle");
  playTone(ctx, 783.99, 0.16, 0.18, 0.044, "triangle");
  playTone(ctx, 1046.5, 0.24, 0.42, 0.048, "sine");
}
