// All sound is made in the browser with Web Audio: no sound files needed.
let ctx = null, master = null, musicGain = null, sfxGain = null;
let muted = false;
let mode = null; // 'calm' | 'night' | null
let step = 0, nextTime = 0, timer = 0, tension = 0;

try { muted = localStorage.getItem('ha-muted') === '1'; } catch { /* storage may be blocked */ }

export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = 0.32;
  musicGain.connect(master);
  sfxGain = ctx.createGain();
  sfxGain.gain.value = 0.7;
  sfxGain.connect(master);
  nextTime = ctx.currentTime + 0.1;
  timer = setInterval(schedule, 50);
}

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('ha-muted', muted ? '1' : '0'); } catch { /* ignore */ }
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.05);
  return muted;
}
export function setMusic(m) { mode = m; step = 0; }
export function setTension(v) { tension = v; }
export function pauseAudio(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); }

// ---------- building blocks ----------
function tone(freq, t, dur, { type = 'sine', vol = 0.3, out = sfxGain, attack = 0.005, slide = 0 } = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(t, dur, { vol = 0.3, freq = 1000, q = 1, type = 'bandpass', out = sfxGain } = {}) {
  if (!ctx) return;
  const len = Math.ceil(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t);
}

const bell = (f, t, vol = 0.12) => {
  tone(f, t, 1.2, { vol, out: musicGain });
  tone(f * 2.76, t, 0.5, { vol: vol * 0.3, out: musicGain });
};
const N = s => 440 * 2 ** ((s - 9) / 12); // semitones from C4

// ---------- music ----------
// Calm: a cosy bell arpeggio (C, Am, F, G). Night: a sneaky bass line that speeds up with danger.
const CHORDS = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]];
function schedule() {
  if (!ctx || !mode) { if (ctx) nextTime = ctx.currentTime + 0.1; return; }
  while (nextTime < ctx.currentTime + 0.2) {
    if (mode === 'calm') {
      const beat = 0.24;
      const chord = CHORDS[Math.floor(step / 8) % 4];
      const n = chord[[0, 1, 2, 1, 0, 2, 1, 2][step % 8]] + 12;
      bell(N(n), nextTime, 0.09);
      if (step % 8 === 0) tone(N(chord[0] - 12), nextTime, 1.8, { type: 'triangle', vol: 0.1, out: musicGain });
      nextTime += beat;
    } else {
      const beat = 0.32 - tension * 0.13;
      const line = [0, 0, 3, 0, 5, 3, 0, -2];
      tone(N(line[step % 8] - 24), nextTime, beat * 0.9, { type: 'triangle', vol: 0.22, out: musicGain });
      if (step % 2) noise(nextTime, 0.04, { vol: 0.05 + tension * 0.05, freq: 7000, type: 'highpass', out: musicGain });
      if (tension > 0.5 && step % 4 === 0) tone(N(line[step % 8] - 12), nextTime, 0.15, { type: 'square', vol: 0.05, out: musicGain });
      nextTime += beat;
    }
    step++;
  }
}

// ---------- sound effects ----------
const now = () => (ctx ? ctx.currentTime : 0);
export const sfx = {
  click() { tone(880, now(), 0.08, { type: 'triangle', vol: 0.15 }); },
  place() { const t = now(); tone(520, t, 0.12, { type: 'triangle', vol: 0.25 }); tone(780, t + 0.07, 0.16, { type: 'triangle', vol: 0.25 }); },
  pickup() { const t = now(); tone(700, t, 0.1, { type: 'triangle', vol: 0.2 }); tone(470, t + 0.07, 0.14, { type: 'triangle', vol: 0.2 }); },
  nope() { tone(180, now(), 0.18, { type: 'square', vol: 0.12 }); },
  tick() { tone(1200, now(), 0.05, { type: 'square', vol: 0.06 }); },
  spotted() { const t = now(); [0, 6, 12].forEach((s, i) => tone(N(s - 5), t + i * 0.06, 0.35, { type: 'sawtooth', vol: 0.1 })); },
  hey() { tone(300, now(), 0.25, { type: 'sawtooth', vol: 0.12, slide: 1.6 }); },
  trap(type) {
    const t = now();
    if (type === 'cars' || type === 'ice') { // slip and thud
      tone(900, t, 0.35, { type: 'sine', vol: 0.25, slide: 0.25 });
      noise(t + 0.3, 0.25, { vol: 0.6, freq: 120, type: 'lowpass' });
    } else if (type === 'balls') { // glass tinkle
      for (let i = 0; i < 6; i++) tone(2000 + Math.random() * 2500, t + i * 0.04, 0.2, { vol: 0.1 });
      tone(520, t + 0.15, 0.4, { type: 'sawtooth', vol: 0.1, slide: 1.5 });
    } else if (type === 'torch') { // whoosh of fire
      noise(t, 0.9, { vol: 0.5, freq: 600, q: 0.6 });
      tone(400, t + 0.1, 0.6, { type: 'sawtooth', vol: 0.08, slide: 2.2 });
    } else if (type === 'paint') { // BONK
      tone(160, t, 0.3, { type: 'square', vol: 0.3, slide: 0.5 });
      noise(t, 0.12, { vol: 0.4, freq: 900 });
    }
  },
  win() { const t = now(); [0, 4, 7, 12, 16].forEach((s, i) => bell(N(s + 12), t + i * 0.13, 0.2)); },
  lose() { const t = now(); [0, -1, -2, -4].forEach((s, i) => tone(N(s), t + i * 0.35, i === 3 ? 0.9 : 0.32, { type: 'sawtooth', vol: 0.12 })); },
  siren() { const t = now(); for (let i = 0; i < 6; i++) tone(i % 2 ? 700 : 950, t + i * 0.45, 0.45, { type: 'square', vol: 0.05 }); },
  banner() { const t = now(); bell(N(12), t, 0.18); bell(N(19), t + 0.12, 0.18); },
};
