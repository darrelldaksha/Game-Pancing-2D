// Efek suara (SFX) sintetis berbasis Web Audio API.
// Semua bunyi dibuat dari OscillatorNode, GainNode, dan noise buffer.
// Tidak ada file audio eksternal, jadi tetap jalan 100% offline di PWA.

const STORAGE_KEY = 'pancing.muted';
const MASTER_VOL = 0.9;

let ctx = null;
let master = null;
let noiseBuffer = null;
let muted = false;

try {
  muted = localStorage.getItem(STORAGE_KEY) === '1';
} catch {
  /* localStorage bisa diblokir; abaikan */
}

function AudioCtor() {
  if (typeof window === 'undefined') return null;
  return window.AudioContext || window.webkitAudioContext || null;
}

function ensure() {
  if (ctx) return ctx;
  const Ctor = AudioCtor();
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER_VOL;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
    master = null;
  }
  return ctx;
}

// Ambil AudioContext yang siap dipakai. Kembalikan null saat mute.
function begin() {
  if (muted) return null;
  const c = ensure();
  if (!c) return null;
  if (c.state === 'suspended') {
    try {
      c.resume().catch(() => {});
    } catch {
      /* abaikan */
    }
  }
  return c;
}

// Aktifkan/resume AudioContext pada sentuhan pertama (syarat browser HP).
export function unlock() {
  const c = ensure();
  if (!c) return;
  if (c.state === 'suspended') {
    try {
      c.resume().catch(() => {});
    } catch {
      /* abaikan */
    }
  }
}

export function installUnlock() {
  if (typeof window === 'undefined') return () => {};
  const events = ['pointerdown', 'touchstart', 'keydown'];
  events.forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }));
  return () => events.forEach((ev) => window.removeEventListener(ev, unlock, { capture: true }));
}

export function isMuted() {
  return muted;
}

export function setMuted(next) {
  muted = Boolean(next);
  try {
    localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
  } catch {
    /* abaikan */
  }
  if (muted) {
    if (master) master.gain.value = 0;
  } else {
    unlock();
    if (master) master.gain.value = MASTER_VOL;
  }
}

function getNoise() {
  if (noiseBuffer) return noiseBuffer;
  const c = ensure();
  if (!c) return null;
  try {
    const len = Math.max(1, Math.floor(c.sampleRate * 1.5));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) d[i] = Math.random() * 2 - 1;
    noiseBuffer = buf;
  } catch {
    noiseBuffer = null;
  }
  return noiseBuffer;
}

// Nada tunggal: gelombang + amplop volume. Frequency ramp hanya jika f1 != f0.
function tone(
  c,
  { type = 'sine', f0, f1 = f0, at = 0, dur = 0.1, vol = 0.15, attack = 0.006, hold = 0, lp = 0 }
) {
  const t0 = c.currentTime + at;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(1, f0), t0);
  if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
  const a = Math.min(Math.max(0.001, attack), dur * 0.5);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + a);
  if (hold > 0) {
    const holdEnd = Math.min(t0 + dur * 0.9, t0 + a + hold);
    g.gain.setValueAtTime(vol, holdEnd);
  }
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  if (lp > 0) {
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lp;
    osc.connect(g).connect(filter).connect(master);
  } else {
    osc.connect(g).connect(master);
  }
  osc.start(t0);
  osc.stop(t0 + dur + 0.04);
}

// Noise buffer (putih) yang dilewatkan filter untuk efek air/angin.
function noise(
  c,
  { at = 0, dur = 0.2, vol = 0.2, type = 'bandpass', f0 = 800, fMid = null, f1 = f0, q = 1, attack = 0.01 }
) {
  const buf = getNoise();
  if (!buf) return;
  const t0 = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const filter = c.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(Math.max(20, f0), t0);
  if (fMid != null) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, fMid), t0 + dur * 0.45);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  } else if (f1 !== f0) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  }
  const g = c.createGain();
  const a = Math.min(Math.max(0.001, attack), dur * 0.4);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0, Math.random() * 0.4);
  src.stop(t0 + dur + 0.04);
}

/* ------------------------------------------------------------ nada musik --- */
const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const B5 = 987.77;
const C6 = 1046.5;
const E4 = 329.63;
const C4 = 261.63;
const B5_COIN = 987.77;
const E6 = 1318.51;

/* -------------------------------------------------------- fungsi efek suara --- */

// (a) Klik UI / buka Tas / buka Fishpedia: "tik/pop" pendek & lembut.
export function click() {
  const c = begin();
  if (!c) return;
  tone(c, { type: 'sine', f0: 600, f1: 800, dur: 0.05, vol: 0.16, attack: 0.004 });
}

// (b) Lempar kail: desiran "wush" 180ms lalu "plup" pelampung 120ms.
export function cast() {
  const c = begin();
  if (!c) return;
  noise(c, { dur: 0.18, vol: 0.2, type: 'bandpass', f0: 500, fMid: 2200, f1: 700, q: 1.2, attack: 0.03 });
  tone(c, { type: 'sine', f0: 300, f1: 550, at: 0.17, dur: 0.12, vol: 0.24, attack: 0.008 });
}

// (c) Ikan menyambar: cipratan air + 2 nada peringatan cepat (880Hz lalu 1174Hz).
export function strike() {
  const c = begin();
  if (!c) return;
  noise(c, { dur: 0.25, vol: 0.32, type: 'bandpass', f0: 1200, fMid: 900, f1: 1800, q: 0.9, attack: 0.012 });
  tone(c, { type: 'triangle', f0: 880, at: 0.02, dur: 0.11, vol: 0.2, attack: 0.004 });
  tone(c, { type: 'square', f0: 1174, at: 0.13, dur: 0.11, vol: 0.1, attack: 0.004 });
}

// (d) Tap tarik ikan: klik mekanis gulungan renyah (~1200Hz, 30ms).
export function reel() {
  const c = begin();
  if (!c) return;
  tone(c, { type: 'triangle', f0: 1200, dur: 0.03, vol: 0.12, attack: 0.002 });
  noise(c, { dur: 0.02, vol: 0.05, type: 'highpass', f0: 1800, attack: 0.002 });
}

// Nada peringatan rendah pelan saat Power Bar masuk zona merah.
export function reelHot() {
  const c = begin();
  if (!c) return;
  tone(c, { type: 'triangle', f0: 220, f1: 185, dur: 0.16, vol: 0.08, attack: 0.012 });
}

// (e) Ganti arah joran: swish lembut sangat singkat (60ms).
export function swish() {
  const c = begin();
  if (!c) return;
  noise(c, { dur: 0.06, vol: 0.1, type: 'bandpass', f0: 900, f1: 1700, q: 1.4, attack: 0.008 });
}

// (f) Berhasil dapat ikan: arpeggio biasa atau fanfare untuk Epik/Legendaris/BARU!.
export function catchFish({ fanfare = false } = {}) {
  const c = begin();
  if (!c) return;
  if (fanfare) {
    const notes = [
      [C5, 0, 0.12],
      [E5, 0.1, 0.12],
      [G5, 0.2, 0.12],
      [B5, 0.3, 0.12],
      [C6, 0.42, 0.33],
    ];
    notes.forEach(([f, at, dur], i) => {
      tone(c, { type: 'triangle', f0: f, at, dur, vol: 0.2, attack: 0.005, hold: i === notes.length - 1 ? 0.12 : 0 });
      tone(c, { type: 'sine', f0: f * 2, at, dur, vol: 0.045, attack: 0.005 });
    });
  } else {
    const notes = [
      [C5, 0],
      [E5, 0.11],
      [G5, 0.22],
    ];
    notes.forEach(([f, at]) => {
      tone(c, { type: 'triangle', f0: f, at, dur: 0.18, vol: 0.2, attack: 0.005 });
    });
  }
}

// (g) Ikan lepas: 2 nada turun sedih (E4 -> C4, 350ms).
export function fail() {
  const c = begin();
  if (!c) return;
  tone(c, { type: 'triangle', f0: E4, at: 0, dur: 0.16, vol: 0.16, attack: 0.008 });
  tone(c, { type: 'triangle', f0: C4, at: 0.17, dur: 0.2, vol: 0.16, attack: 0.008 });
}

// (h) Jual ikan / dapat koin: "cling-cling!" (B5 -> E6, 200ms).
export function coin() {
  const c = begin();
  if (!c) return;
  tone(c, { type: 'triangle', f0: B5_COIN, at: 0, dur: 0.09, vol: 0.15, attack: 0.003 });
  tone(c, { type: 'sine', f0: B5_COIN * 1.5, at: 0, dur: 0.08, vol: 0.05, attack: 0.003 });
  tone(c, { type: 'triangle', f0: E6, at: 0.08, dur: 0.14, vol: 0.15, attack: 0.003 });
}

// (i) Beli upgrade tas / pancingan: chord naik cepat (300ms).
export function upgrade() {
  const c = begin();
  if (!c) return;
  [C5, E5, G5, C6].forEach((f, i) => {
    const at = i * 0.045;
    tone(c, { type: 'triangle', f0: f, at, dur: 0.2, vol: 0.11, attack: 0.006, hold: 0.04 });
    tone(c, { type: 'sine', f0: f / 2, at, dur: 0.2, vol: 0.05, attack: 0.008 });
  });
}

// (j) Berangkat Bus: klakson bus singkat lembut.
export function bus() {
  const c = begin();
  if (!c) return;
  tone(c, { type: 'sawtooth', f0: 311, f1: 294, dur: 0.3, vol: 0.1, attack: 0.02, hold: 0.14, lp: 900 });
  tone(c, { type: 'sawtooth', f0: 370, f1: 349, dur: 0.28, vol: 0.07, attack: 0.02, hold: 0.12, lp: 1000 });
}

// Berangkat Kapal: peluit kapal bernada rendah lembut.
export function ship() {
  const c = begin();
  if (!c) return;
  tone(c, { type: 'triangle', f0: 110, f1: 104, dur: 0.9, vol: 0.14, attack: 0.09, hold: 0.38, lp: 700 });
  tone(c, { type: 'sine', f0: 165, f1: 156, dur: 0.86, vol: 0.09, attack: 0.09, hold: 0.36 });
  noise(c, { dur: 0.85, vol: 0.04, type: 'lowpass', f0: 500, attack: 0.12 });
}

// (k) Buang / lepas ikan: "plup" lembut masuk ke air.
export function discard() {
  const c = begin();
  if (!c) return;
  tone(c, { type: 'sine', f0: 330, f1: 520, dur: 0.13, vol: 0.18, attack: 0.008 });
  noise(c, { at: 0.1, dur: 0.09, vol: 0.06, type: 'bandpass', f0: 1100, f1: 600, q: 1.2, attack: 0.015 });
}
