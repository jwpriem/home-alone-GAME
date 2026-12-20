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
  connectOwn();
}

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('ha-muted', muted ? '1' : '0'); } catch { /* ignore */ }
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.05);
  return muted;
}
export function setMusic(m) { mode = m; step = 0; if (own) m ? own.play().catch(() => {}) : own.pause(); }

// ---------- your own music ----------
// A song picked from your own computer. It stays in this browser (IndexedDB)
// and is never uploaded anywhere.
let own = null, ownNode = null, ownUrl = null, isOwn = false;
// the music an admin uploaded for every player: used when you have not picked your own song
let shared = null; // { id, blob, name }
const DB = () => new Promise((res, rej) => {
  const r = indexedDB.open('ha-music', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('songs');
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
async function dbDo(mode, fn) {
  const db = await DB();
  return new Promise((res, rej) => {
    const tx = db.transaction('songs', mode);
    const req = fn(tx.objectStore('songs'));
    tx.oncomplete = () => res(req.result);
    tx.onerror = () => rej(tx.error);
  });
}
function useSong(blob) {
  if (ownUrl) URL.revokeObjectURL(ownUrl);
  ownUrl = URL.createObjectURL(blob);
  if (!own) { own = new Audio(); own.loop = true; }
  own.src = ownUrl;
  connectOwn();
  if (mode) own.play().catch(() => {});
}
function connectOwn() {
  if (!own || !ctx || ownNode) return;
  ownNode = ctx.createMediaElementSource(own);
  const g = ctx.createGain();
  g.gain.value = 1.6; // musicGain is tuned for the soft built-in tune
  ownNode.connect(g).connect(musicGain);
}
export const ownSongName = () => (own && isOwn ? own.dataset.name : null);
export async function setOwnSong(file) {
  useSong(file);
  own.dataset.name = file.name;
  isOwn = true;
  try { await dbDo('readwrite', s => s.put({ blob: file, name: file.name }, 'song')); } catch { /* private mode: only for this visit */ }
}
export async function loadOwnSong() {
  try {
    const rec = await dbDo('readonly', s => s.get('song'));
    if (rec) { useSong(rec.blob); own.dataset.name = rec.name; isOwn = true; }
  } catch { /* no stored song */ }
  return ownSongName();
}
export async function clearOwnSong() {
  if (own) { own.pause(); own.removeAttribute('src'); own.load(); own.dataset.name = ''; }
  own = null; ownNode = null; isOwn = false;
  try { await dbDo('readwrite', s => s.delete('song')); } catch { /* ignore */ }
  if (shared) useShared();
}
function useShared() {
  useSong(shared.blob);
  own.dataset.name = shared.name;
}
// The admin's song. cached(): the copy this browser kept, if it is still the current one.
export async function cachedSharedSong(id) {
  try {
    const rec = await dbDo('readonly', s => s.get('shared'));
    return rec && rec.id === id ? rec.blob : null;
  } catch { return null; }
}
export async function setSharedSong(info, blob) {
  if (!info) {
    shared = null;
    if (own && !isOwn) { own.pause(); own.removeAttribute('src'); own.load(); own = null; ownNode = null; }
    try { await dbDo('readwrite', s => s.delete('shared')); } catch { /* ignore */ }
    return;
  }
  shared = { id: info.id, blob, name: info.name };
  try { await dbDo('readwrite', s => s.put({ id: info.id, blob, name: info.name }, 'shared')); } catch { /* ignore */ }
  if (!isOwn) useShared();
}
export const sharedSongName = () => (shared ? shared.name : null);
export function setTension(v) { tension = v; }
export function pauseAudio(p) {
  if (ctx) p ? ctx.suspend() : ctx.resume();
  if (own && mode) p ? own.pause() : own.play().catch(() => {});
}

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

// One shared second of white noise, played from a random spot: making a new
// buffer for every hi-hat would feed the garbage collector and cause hitches.
let noiseBuf = null;
function noise(t, dur, { vol = 0.3, freq = 1000, q = 1, type = 'bandpass', out = sfxGain } = {}) {
  if (!ctx) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.9);
  src.stop(t + dur + 0.05);
}

const bell = (f, t, vol = 0.12) => {
  tone(f, t, 1.2, { vol, out: musicGain });
  tone(f * 2.76, t, 0.5, { vol: vol * 0.3, out: musicGain });
};
const N = s => 440 * 2 ** ((s - 9) / 12); // semitones from C4

// ---------- music ----------
// Soft electric-piano voice: a warm triangle with a quiet octave on top.
function piano(f, t, vol) {
  tone(f, t, 1.4, { type: 'triangle', vol, out: musicGain, attack: 0.004 });
  tone(f * 2, t, 0.6, { type: 'sine', vol: vol * 0.35, out: musicGain, attack: 0.004 });
}
function kick(t, v = 1) {
  tone(120, t, 0.35, { type: 'sine', vol: 0.55 * v, out: musicGain, attack: 0.002, slide: 0.3 });
}
function snare(t) {
  noise(t, 0.18, { vol: 0.16, freq: 1800, q: 0.7, out: musicGain });
  tone(190, t, 0.1, { type: 'triangle', vol: 0.12, out: musicGain, attack: 0.002, slide: 0.7 });
}
// Four bars: chord voicing, a melody note on some sixteenths, and the bass root.
const mel = o => { const a = new Array(16).fill(null); for (const k in o) a[k] = o[k]; return a; };
const HIPHOP = [
  { chord: [0, 4, 7, 11], bass: -15, melody: mel({ 3: 16, 6: 14, 10: 12, 14: 11 }) },
  { chord: [5, 9, 12, 16], bass: -10, melody: mel({ 3: 17, 6: 16, 10: 12, 13: 9 }) },
  { chord: [4, 9, 12, 16], bass: -19, melody: mel({ 2: 16, 6: 14, 9: 12, 12: 9, 14: 12 }) },
  { chord: [2, 5, 8, 11], bass: -20, melody: mel({ 3: 14, 6: 11, 10: 8, 14: 11 }) },
];
// Calm: the boom-bap groove above. Night: a sneaky bass line that speeds up with danger.
function schedule() {
  if (!ctx || !mode || own) { if (ctx) nextTime = ctx.currentTime + 0.1; return; }
  while (nextTime < ctx.currentTime + 0.2) {
    if (mode === 'calm') {
      // "Kevin's Beat": an original laid-back 90s boom-bap groove at 90 BPM,
      // a mellow piano loop over Am9, Dm9, Fmaj7 and E7(b9).
      const sixteenth = 60 / 90 / 4;
      const i = step % 16, bar = Math.floor(step / 16) % 4;
      const t = nextTime + (i % 2 ? sixteenth * 0.22 : 0); // swing
      const c = HIPHOP[bar];
      if (i === 0) c.chord.forEach((n, j) => piano(N(n), t + j * 0.012, 0.07)); // a rolled chord
      if (i === 8 && bar % 2) c.chord.slice(1).forEach(n => piano(N(n), t, 0.04));
      const m = c.melody[i];
      if (m != null) piano(N(m), t, 0.085);
      if (i === 0 || i === 7 || i === 10) tone(N(c.bass), t, i === 0 ? 0.9 : 0.4, { type: 'sine', vol: 0.3, out: musicGain, attack: 0.01 });
      if (i === 0 || i === 10 || (i === 7 && bar === 3)) kick(t, i === 7 ? 0.5 : 1);
      if (i === 4 || i === 12) snare(t);
      if (i % 2 === 0) noise(t, i === 14 ? 0.2 : 0.035, { vol: i % 4 ? 0.025 : 0.04, freq: 8000, type: 'highpass', out: musicGain });
      if (Math.random() < 0.08) noise(t, 0.01, { vol: 0.02, freq: 3000, q: 4, out: musicGain }); // vinyl crackle
      nextTime += sixteenth;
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
  whistle() { // a cheeky two-note whistle
    const t = now();
    tone(1300, t, 0.22, { type: 'sine', vol: 0.22, attack: 0.03, slide: 1.7 });
    tone(2100, t + 0.26, 0.42, { type: 'sine', vol: 0.22, attack: 0.03, slide: 0.55 });
  },
  throw() { noise(now(), 0.18, { vol: 0.35, freq: 900, type: 'bandpass' }); },
  zip() { noise(now(), 2.2, { vol: 0.25, freq: 1800, type: 'bandpass' }); tone(500, now(), 2.2, { type: 'sine', vol: 0.06, slide: 1.8 }); },
  power(on) { const t = now(); on ? [0, 7].forEach((s, i) => tone(N(s), t + i * 0.08, 0.15, { type: 'square', vol: 0.06 })) : (tone(220, t, 0.6, { type: 'sawtooth', vol: 0.12, slide: 0.3 }), noise(t, 0.15, { vol: 0.5, freq: 3000, type: 'highpass' })); },
  step(v) { noise(now(), 0.08, { vol: 0.5 * v, freq: 160, type: 'lowpass' }); },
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
