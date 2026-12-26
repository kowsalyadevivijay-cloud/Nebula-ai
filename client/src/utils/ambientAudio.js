const MODE_KEY = "nebula-ambient-mode";
const VOL_KEY = "nebula-ambient-vol";

let ctx = null;
let masterGain = null;
let activeNodes = [];
let currentMode = "off";

function getVolume() {
  try {
    const v = Number(localStorage.getItem(VOL_KEY));
    if (!Number.isNaN(v) && v >= 0 && v <= 1) return v;
  } catch {
    return 0.25;
  }
  return 0.25;
}

export function loadAmbientPrefs() {
  let mode = "off";
  try {
    const saved = localStorage.getItem(MODE_KEY);
    if (saved === "rain" || saved === "drone" || saved === "off") mode = saved;
  } catch {
    mode = "off";
  }
  return { mode, volume: getVolume() };
}

export function saveAmbientPrefs(mode, volume) {
  try {
    if (mode) localStorage.setItem(MODE_KEY, mode);
    if (typeof volume === "number") localStorage.setItem(VOL_KEY, String(volume));
  } catch {
    // Ignore storage errors.
  }
}

function stopNodes() {
  for (const node of activeNodes) {
    try {
      if (typeof node.stop === "function") node.stop();
      if (typeof node.disconnect === "function") node.disconnect();
    } catch {
      // Ignore already stopped nodes.
    }
  }
  activeNodes = [];
}

function ensureContext() {
  if (typeof window === "undefined") return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!ctx) {
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = getVolume();
    masterGain.connect(ctx.destination);
  }
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export function setAmbientVolume(volume) {
  const safe = Math.min(1, Math.max(0, Number(volume) || 0));
  saveAmbientPrefs(null, safe);
  if (masterGain && ctx) {
    masterGain.gain.setTargetAtTime(safe, ctx.currentTime, 0.08);
  }
}

export function setAmbientMode(mode) {
  currentMode = mode;
  saveAmbientPrefs(mode, null);
  stopNodes();

  if (mode === "off") return;

  const audioCtx = ensureContext();
  if (!audioCtx || !masterGain) return;

  if (mode === "rain") {
    const bufferSize = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.4;
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 900;
    filter.Q.value = 0.6;

    const subGain = audioCtx.createGain();
    subGain.gain.value = 0.4;

    noise.connect(filter);
    filter.connect(subGain);
    subGain.connect(masterGain);
    noise.start();
    activeNodes = [noise, filter, subGain];
  } else if (mode === "drone") {
    const freqs = [110, 164.81, 220.4];
    const subGain = audioCtx.createGain();
    subGain.gain.value = 0.14;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 340;
    filter.connect(subGain);
    subGain.connect(masterGain);

    const oscs = freqs.map((f, idx) => {
      const osc = audioCtx.createOscillator();
      osc.type = idx === 2 ? "triangle" : "sine";
      osc.frequency.value = f;
      osc.connect(filter);
      osc.start();
      return osc;
    });
    activeNodes = [...oscs, filter, subGain];
  }
}

export function getAmbientMode() {
  return currentMode;
}
