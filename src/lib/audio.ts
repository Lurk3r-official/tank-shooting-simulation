/* Web Audio synthesized sound effects — no asset files needed. */

let ctx: AudioContext | null = null;
let muted = false;

function ac(): AudioContext {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setMuted(m: boolean) {
  muted = m;
}
export function isMuted() {
  return muted;
}

function noiseBuffer(a: AudioContext, seconds: number): AudioBuffer {
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * seconds), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function envGain(a: AudioContext, vol: number, attack: number, decay: number, when = 0): GainNode {
  const g = a.createGain();
  const t = a.currentTime + when;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}

function noiseBurst(a: AudioContext, seconds: number, filterType: BiquadFilterType, f0: number, f1: number, vol: number, attack: number, decay: number, when = 0) {
  const src = a.createBufferSource();
  src.buffer = noiseBuffer(a, seconds);
  const flt = a.createBiquadFilter();
  flt.type = filterType;
  const t = a.currentTime + when;
  flt.frequency.setValueAtTime(f0, t);
  flt.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + decay);
  const g = envGain(a, vol, attack, decay, when);
  src.connect(flt).connect(g).connect(a.destination);
  src.start(t);
  src.stop(t + seconds);
}

function tone(a: AudioContext, type: OscillatorType, f0: number, f1: number, vol: number, decay: number, when = 0) {
  const osc = a.createOscillator();
  osc.type = type;
  const t = a.currentTime + when;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + decay);
  const g = envGain(a, vol, 0.005, decay, when);
  osc.connect(g).connect(a.destination);
  osc.start(t);
  osc.stop(t + decay + 0.1);
}

export const sfx = {
  fire() {
    if (muted) return;
    try {
      const a = ac();
      noiseBurst(a, 0.5, "lowpass", 4000, 150, 0.7, 0.005, 0.45);
      tone(a, "sine", 110, 38, 0.9, 0.5);
      tone(a, "square", 70, 30, 0.25, 0.3);
    } catch { /* audio unavailable */ }
  },
  penetration() {
    if (muted) return;
    try {
      const a = ac();
      noiseBurst(a, 0.15, "highpass", 3000, 1200, 0.65, 0.002, 0.12);
      tone(a, "sine", 160, 45, 0.8, 0.4, 0.03);
      noiseBurst(a, 1.2, "lowpass", 900, 120, 0.35, 0.02, 1.0, 0.08);
    } catch { /* audio unavailable */ }
  },
  blocked() {
    if (muted) return;
    try {
      const a = ac();
      tone(a, "square", 520, 180, 0.3, 0.18);
      tone(a, "sine", 1240, 900, 0.2, 0.14, 0.01);
      noiseBurst(a, 0.2, "bandpass", 2400, 900, 0.4, 0.002, 0.18);
      tone(a, "sine", 90, 50, 0.5, 0.3, 0.02);
    } catch { /* audio unavailable */ }
  },
  ricochet() {
    if (muted) return;
    try {
      const a = ac();
      tone(a, "sawtooth", 900, 2600, 0.22, 0.16);
      tone(a, "sine", 2600, 300, 0.28, 0.55, 0.14);
      noiseBurst(a, 0.12, "highpass", 4000, 2500, 0.3, 0.002, 0.1);
    } catch { /* audio unavailable */ }
  },
  aps() {
    if (muted) return;
    try {
      const a = ac();
      tone(a, "square", 1500, 1500, 0.16, 0.07);
      tone(a, "square", 1900, 1900, 0.16, 0.07, 0.1);
      noiseBurst(a, 0.35, "lowpass", 3000, 300, 0.5, 0.003, 0.3, 0.22);
      tone(a, "sine", 140, 55, 0.6, 0.35, 0.22);
    } catch { /* audio unavailable */ }
  },
  cookOff() {
    if (muted) return;
    try {
      const a = ac();
      noiseBurst(a, 2.2, "lowpass", 2500, 60, 1.0, 0.01, 2.0);
      tone(a, "sine", 70, 24, 1.1, 1.8);
      for (let i = 0; i < 6; i++) noiseBurst(a, 0.08, "bandpass", 1800 + Math.random() * 2400, 400, 0.25, 0.002, 0.07, 0.3 + i * 0.18 + Math.random() * 0.1);
    } catch { /* audio unavailable */ }
  },
  click() {
    if (muted) return;
    try {
      const a = ac();
      tone(a, "sine", 700, 500, 0.12, 0.05);
    } catch { /* audio unavailable */ }
  },
};
