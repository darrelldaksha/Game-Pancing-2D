import { useCallback, useEffect, useRef, useState } from 'react';
import { RARITY, formatBerat, pediaEntry, rarityLabel, rollFish } from '../game/fishData.js';
import { formatKoin, getRod } from '../game/playerData.js';
import * as sfx from '../game/sfx.js';
import { CoinIcon } from './icons.jsx';
import { prioritizeFpp } from '../game/assetQueue.js';

// Latar FPP penuh per zona. anchor = titik di air dalam koordinat gambar (0..1),
// supaya posisi pelampung tetap pas walau gambar dipotong object-fit: cover.
const BG_W = 1530;
const BG_H = 2720;
const THEMES = {
  sungai: { label: 'Sungai', bg: '/bg/sungai.jpg', anchor: { u: 0.5, v: 0.66 } },
  pantai: { label: 'Pantai', bg: '/bg/pantai.jpg', anchor: { u: 0.52, v: 0.52 } },
  laut: { label: 'Laut', bg: '/bg/laut.jpg', anchor: { u: 0.52, v: 0.58 } },
};

// Warna joran sesuai pancingan yang dipakai.
const ROD_LOOKS = {
  bambu: {
    a: '#5a3416', b: '#8a5524', c: '#d7ae5b', accent: '#4a2c12', accentWidth: 3.2,
    highlight: 'rgba(255, 232, 170, 0.45)', reel: '#c9a35a', reelDark: '#3a2412',
  },
  standar: {
    a: '#33485c', b: '#6888a4', c: '#b5d2e8', accent: '#3d9bd6', accentWidth: 3,
    highlight: 'rgba(225, 245, 255, 0.55)', reel: '#415a70', reelDark: '#182633',
  },
  profesional: {
    a: '#0b0d10', b: '#1b1f25', c: '#343a44', accent: '#f2c14a', accentWidth: 3.4,
    highlight: 'rgba(255, 224, 130, 0.38)', reel: '#1b1f25', reelDark: '#090a0c',
  },
};

const CAST_ANIM_MS = 450;

// Mekanik tarik ikan: 2 variabel (akurasi arah + kekuatan tap).
// Nilai di FIGHT adalah standar zona Laut (sulit). Zona lain memakai pengali.
const FIGHT = {
  startProgress: 30,
  gain: 22, // %/detik saat arah & kekuatan benar
  loss: 8, // %/detik saat salah satu salah
  decay: 19, // kekuatan turun alami per detik
  tap: 6.5, // tambahan kekuatan tiap tap TARIK
  fishSpeed: 0.5, // kecepatan siluet ikan (unit normal -1..1 per detik)
};

// Penyetelan per zona. rentang ganti arah ikan dalam milidetik [min, maks].
// Laut = pengaturan lama (tidak diubah).
const ZONE_FIGHT = {
  sungai: {
    gainMul: 2.2,
    lossMul: 0.4,
    decayMul: 0.7, // power turun alami lebih santai
    firstFlip: [3000, 4000],
    flip: [3000, 4000], // ganti arah tiap 3-4 detik
  },
  pantai: {
    gainMul: 1.5,
    lossMul: 0.7,
    decayMul: 1,
    firstFlip: [2000, 3000],
    flip: [2000, 3000], // ganti arah tiap 2-3 detik
  },
  laut: {
    gainMul: 1,
    lossMul: 1,
    decayMul: 1,
    firstFlip: [2100, 3500],
    flip: [2000, 3500],
  },
};

const randBetween = ([lo, hi]) => lo + Math.random() * (hi - lo);

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// Petakan titik (u, v) pada gambar ke layar dengan aturan object-fit: cover.
const bobberBase = (w, h, anchor) => {
  const scale = Math.max(w / BG_W, h / BG_H);
  const dw = BG_W * scale;
  const dh = BG_H * scale;
  return { x: (w - dw) / 2 + anchor.u * dw, y: (h - dh) / 2 + anchor.v * dh };
};

function vibrate(pattern) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    /* getaran tidak didukung; abaikan */
  }
}

const freshFight = () => ({
  progress: FIGHT.startProgress,
  power: 50,
  fishNorm: 0,
  fishDir: 1,
  aim: 'center',
  lean: 0,
  dirOk: false,
  inZone: true,
  nextFlipAt: 0,
  lastPulse: 0,
  lastSplashAt: 0,
});

export default function FishingView({ zoneId, profile, onUpdateProfile, onClose, onToast, sendCatch }) {
  const canvasRef = useRef(null);
  const sizeRef = useRef({ w: 360, h: 640 });
  const phaseRef = useRef('idle');
  const castAtRef = useRef(0);
  const landedRef = useRef(false);
  const waitTimer = useRef(null);
  const fightRef = useRef(freshFight());
  const particlesRef = useRef([]);
  const ripplesRef = useRef([]);
  const flashRef = useRef(-9999);

  const progressTrackRef = useRef(null);
  const progressFillRef = useRef(null);
  const progressPctRef = useRef(null);
  const powerFillRef = useRef(null);
  // Status Fishpedia disimpan setelah pop-up tangkapan ditutup.
  const pendingPediaRef = useRef([]);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const [phase, setPhase] = useState('idle'); // idle | waiting | fight | escaped | caught
  const [caught, setCaught] = useState(null);
  const [bgStatus, setBgStatus] = useState('loading'); // loading | ok | error
  const bgRef = useRef(null);
  const [fishDir, setFishDir] = useState(1);
  const [aim, setAim] = useState('center');
  const [warning, setWarning] = useState('');

  const theme = THEMES[zoneId] || THEMES.sungai;
  const fightCfg = ZONE_FIGHT[zoneId] || ZONE_FIGHT.laut;

  // FPP zona ini didahulukan saat memancing; jika belum siap, tampilkan indikator.
  useEffect(() => {
    prioritizeFpp(zoneId);
    const el = bgRef.current;
    setBgStatus(el && el.complete && el.naturalWidth > 0 ? 'ok' : 'loading');
  }, [zoneId, theme.bg]);
  const rodInfo = getRod(profile.rod);
  const lookRef = useRef(ROD_LOOKS[rodInfo.id] || ROD_LOOKS.bambu);
  lookRef.current = ROD_LOOKS[rodInfo.id] || ROD_LOOKS.bambu;

  const bagCount = Array.isArray(profile.isiTas) ? profile.isiTas.length : 0;
  const levelTas = profile.levelTas || 1;
  const full = bagCount >= levelTas;

  const goPhase = useCallback((next) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const clearTimers = useCallback(() => {
    clearTimeout(waitTimer.current);
  }, []);

  // Simpan tangkapan yang tertunda ke Fishpedia: fishpedia[fishId] + rekor berat.
  const flushPedia = useCallback(() => {
    const pend = pendingPediaRef.current;
    if (!pend.length) return;
    pendingPediaRef.current = [];
    onUpdateProfile((p) => {
      const prevPedia = p.fishpedia && typeof p.fishpedia === 'object' ? p.fishpedia : {};
      const nextPedia = { ...prevPedia };
      for (const entry of pend) {
        const old = pediaEntry(nextPedia, entry.fishId);
        nextPedia[entry.fishId] = {
          count: old.count + 1,
          maxBerat: Math.max(old.maxBerat, entry.berat),
        };
      }
      return { ...p, fishpedia: nextPedia };
    });
  }, [onUpdateProfile]);

  useEffect(
    () => () => {
      clearTimers();
      vibrate(0);
      flushPedia();
    },
    [clearTimers, flushPedia]
  );

  /* ---------------------------------------------------- efek air (splash) --- */
  const spawnSplash = useCallback((x, y, count = 8, force = 1) => {
    const arr = particlesRef.current;
    for (let i = 0; i < count; i += 1) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
      const sp = (60 + Math.random() * 170) * force;
      const life = 0.45 + Math.random() * 0.35;
      arr.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life,
        max: life,
        size: 1.8 + Math.random() * 2.6,
      });
    }
    if (arr.length > 180) arr.splice(0, arr.length - 180);
  }, []);

  const spawnRipple = useCallback((x, y, maxR, life = 700) => {
    const arr = ripplesRef.current;
    arr.push({ x, y, maxR, life, age: 0 });
    if (arr.length > 24) arr.splice(0, arr.length - 24);
  }, []);

  /* -------------------------------------------------------- alur memancing --- */
  const startFight = useCallback(
    (now) => {
      const dir = Math.random() < 0.5 ? -1 : 1;
      fightRef.current = {
        ...freshFight(),
        fishDir: dir,
        nextFlipAt: now + randBetween(fightCfg.firstFlip),
        lastSplashAt: now,
      };
      setFishDir(dir);
      setAim('center');
      setWarning('');
      goPhase('fight');
    },
    [goPhase, fightCfg]
  );

  const startCast = useCallback(() => {
    flushPedia();
    if (bagCount >= levelTas) {
      onToast('Tas penuh! Jual ikanmu di Toko Kucing di Sungai.');
      return;
    }
    clearTimers();
    setCaught(null);
    setWarning('');
    setAim('center');
    landedRef.current = false;
    castAtRef.current = performance.now();
    sfx.cast();
    goPhase('waiting');

    const waitMs = 2000 + Math.random() * 2000; // acak 2-4 detik
    waitTimer.current = setTimeout(() => {
      const now = performance.now();
      const { w, h } = sizeRef.current;
      const base = bobberBase(w, h, theme.anchor);
      flashRef.current = now;
      spawnRipple(base.x, base.y + 4, Math.max(70, w * 0.24), 800);
      spawnSplash(base.x, base.y - 2, 24, 1.15);
      vibrate([120, 60, 120]);
      sfx.strike();
      startFight(now);
    }, waitMs);
  }, [flushPedia, bagCount, levelTas, onToast, clearTimers, goPhase, theme, spawnRipple, spawnSplash, startFight]);

  const finishCatch = useCallback(() => {
    if (phaseRef.current !== 'fight') return;
    if (bagCount >= levelTas) {
      onToast('Tas penuh! Jual ikanmu di Toko Kucing di Sungai.');
      goPhase('idle');
      return;
    }

    const result = rollFish(zoneId);
    const item = {
      fishId: result.fish.id,
      nama: result.fish.nama,
      berat: result.berat,
      harga: result.harga,
      rarity: result.fish.rarity,
      zone: zoneId,
    };

    // Cek SEBELUM masuk Fishpedia: apakah ini tangkapan pertama jenis ikan ini?
    const prevPedia =
      profileRef.current.fishpedia && typeof profileRef.current.fishpedia === 'object'
        ? profileRef.current.fishpedia
        : {};
    const alreadyKnown = pediaEntry(prevPedia, result.fish.id).count > 0;
    const isNew = !alreadyKnown;

    onUpdateProfile((p) => {
      const isi = Array.isArray(p.isiTas) ? p.isiTas : [];
      if (isi.length >= p.levelTas) return p;
      return { ...p, isiTas: [...isi, item] };
    });
    // Fishpedia + rekor berat baru ditulis saat pop-up tangkapan ditutup.
    pendingPediaRef.current.push({ fishId: result.fish.id, berat: result.berat });

    vibrate(0);
    setCaught({ ...result, item, isNew });
    goPhase('caught');
    sfx.catchFish({
      fanfare: result.rarity === 'Epic' || result.rarity === 'Legendary' || isNew,
    });

    if (sendCatch && (result.rarity === 'Epic' || result.rarity === 'Legendary')) {
      sendCatch({ fish: result.fish.nama, rarity: result.rarity, zone: zoneId });
    }
  }, [bagCount, levelTas, zoneId, onUpdateProfile, sendCatch, onToast, goPhase]);

  const escapeFish = useCallback(() => {
    if (phaseRef.current !== 'fight') return;
    vibrate([80, 50, 80]);
    setWarning('');
    goPhase('escaped');
    sfx.fail();
  }, [goPhase]);

  /* ------------------------------------- loop tarik ikan (Fase 2: 2 variabel) --- */
  useEffect(() => {
    if (phase !== 'fight') return undefined;
    let raf = 0;
    let last = performance.now();

    const step = (now) => {
      if (phaseRef.current !== 'fight') return;
      const f = fightRef.current;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;

      // Variabel 2: kekuatan turun alami; tap menambah kekuatan.
      f.power = clamp(f.power - FIGHT.decay * fightCfg.decayMul * dt, 0, 100);
      const width = rodInfo.sweetSpot;
      const lo = 50 - width / 2;
      const hi = 50 + width / 2;
      const inZone = f.power >= lo && f.power <= hi;
      const tooStrong = f.power > hi;
      const tooWeak = f.power < lo;

      // Variabel 1: ikan berubah arah ke kiri/kanan secara berkala.
      f.fishNorm += f.fishDir * FIGHT.fishSpeed * dt;
      let flipped = false;
      if (f.fishNorm >= 1 || f.fishNorm <= -1) {
        f.fishDir *= -1;
        f.fishNorm = 0.58 * f.fishDir;
        flipped = true;
      } else if (now >= f.nextFlipAt) {
        f.fishDir *= -1;
        flipped = true;
      }
      if (flipped) {
        f.nextFlipAt = now + randBetween(fightCfg.flip);
        setFishDir(f.fishDir);
        const { w, h } = sizeRef.current;
        const base = bobberBase(w, h, theme.anchor);
        spawnRipple(base.x + f.fishNorm * w * 0.2, base.y + h * 0.03, Math.max(40, w * 0.13), 550);
        spawnSplash(base.x + f.fishNorm * w * 0.2, base.y + h * 0.02, 5, 0.55);
      }

      const dirOk =
        f.aim !== 'center' &&
        ((f.fishDir === 1 && f.aim === 'left') || (f.fishDir === -1 && f.aim === 'right'));
      f.dirOk = dirOk;
      f.inZone = inZone;

      // Aturan progres (kecepatan sesuai zona).
      if (dirOk && inZone) f.progress = clamp(f.progress + FIGHT.gain * fightCfg.gainMul * dt, 0, 100);
      else f.progress = clamp(f.progress - FIGHT.loss * fightCfg.lossMul * dt, 0, 100);

      // Bar progres & kekuatan (langsung ke DOM agar mulus 60 fps).
      if (progressFillRef.current) progressFillRef.current.style.width = `${f.progress}%`;
      if (progressTrackRef.current) progressTrackRef.current.classList.toggle('gain', dirOk && inZone);
      if (progressPctRef.current) progressPctRef.current.textContent = `${Math.round(f.progress)}%`;
      if (powerFillRef.current) {
        powerFillRef.current.style.height = `${f.power}%`;
        powerFillRef.current.classList.toggle('in', inZone);
        powerFillRef.current.classList.toggle('high', tooStrong);
        powerFillRef.current.classList.toggle('low', tooWeak);
      }

      let nextWarn = '';
      if (!dirOk) nextWarn = 'Lawan arah ikan!';
      else if (tooStrong) nextWarn = 'Terlalu kuat!';
      else if (tooWeak) nextWarn = 'Tap lebih cepat!';
      setWarning((prev) => (prev === nextWarn ? prev : nextWarn));

      // Cipratan kecil berkala selama tarik-menarik.
      if (now - f.lastSplashAt > 520) {
        f.lastSplashAt = now;
        const { w, h } = sizeRef.current;
        const base = bobberBase(w, h, theme.anchor);
        spawnRipple(base.x, base.y + 5, w * 0.09, 560);
        spawnSplash(base.x + (Math.random() - 0.5) * 20, base.y + 2, 4, 0.5);
      }

      if (f.progress >= 100) {
        f.progress = 100;
        finishCatch();
        return;
      }
      if (f.progress <= 0) {
        f.progress = 0;
        escapeFish();
        return;
      }
      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase, rodInfo.sweetSpot, theme, fightCfg, finishCatch, escapeFish, spawnRipple, spawnSplash]);

  /* --------------------------------------------------------------- aksi tap --- */
  const tapPower = useCallback(() => {
    if (phaseRef.current !== 'fight') return;
    const f = fightRef.current;
    const hi = 50 + rodInfo.sweetSpot / 2;
    const wasHot = f.power > hi;
    f.power = clamp(f.power + FIGHT.tap, 0, 100);
    f.lastPulse = performance.now();
    sfx.reel();
    if (!wasHot && f.power > hi) sfx.reelHot(); // baru masuk zona merah
    const { w, h } = sizeRef.current;
    const base = bobberBase(w, h, theme.anchor);
    spawnSplash(base.x + (Math.random() - 0.5) * 26, base.y + 2, 3, 0.55);
  }, [theme, rodInfo.sweetSpot, spawnSplash]);

  const chooseAim = useCallback((side) => {
    if (phaseRef.current !== 'fight') return;
    const changed = fightRef.current.aim !== side;
    fightRef.current.aim = side;
    setAim(side);
    if (changed) sfx.swish();
  }, []);

  // Respons cepat saat disentuh (pointerdown), tetap bisa dipicu keyboard (click detail 0).
  const press = (fn) => ({
    onPointerDown: (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      fn();
    },
    onClick: (e) => {
      if (e.detail === 0) fn();
    },
  });

  /* ------------------------------------------------------- kanvas FPP --- */
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return undefined;
    const ctx = cv.getContext('2d');
    if (!ctx) return undefined;

    let raf = 0;
    let w = 1;
    let h = 1;
    let dpr = 1;

    const resize = () => {
      const rect = cv.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      cv.width = Math.max(1, Math.round(w * dpr));
      cv.height = Math.max(1, Math.round(h * dpr));
      sizeRef.current = { w, h };
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    const drawRodPoly = (p0, p1, p2, look, now, reeling) => {
      const N = 26;
      const pts = [];
      for (let i = 0; i <= N; i += 1) {
        const u = i / N;
        const inv = 1 - u;
        const x = inv * inv * p0.x + 2 * inv * u * p1.x + u * u * p2.x;
        const y = inv * inv * p0.y + 2 * inv * u * p1.y + u * u * p2.y;
        const dx = 2 * inv * (p1.x - p0.x) + 2 * u * (p2.x - p1.x);
        const dy = 2 * inv * (p1.y - p0.y) + 2 * u * (p2.y - p1.y);
        const len = Math.hypot(dx, dy) || 1;
        const half = (11 * (1 - u) + 2.6 * u) * (w < 360 ? 0.86 : 1);
        pts.push({ x, y, nx: -dy / len, ny: dx / len, half });
      }

      // Batang joran (poligon meruncing mengikuti kurva).
      ctx.beginPath();
      pts.forEach((pt, i) => {
        const x = pt.x + pt.nx * pt.half;
        const y = pt.y + pt.ny * pt.half;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      for (let i = pts.length - 1; i >= 0; i -= 1) {
        const pt = pts[i];
        ctx.lineTo(pt.x - pt.nx * pt.half, pt.y - pt.ny * pt.half);
      }
      ctx.closePath();
      const grad = ctx.createLinearGradient(p0.x, p0.y, p2.x, p2.y);
      grad.addColorStop(0, look.a);
      grad.addColorStop(0.55, look.b);
      grad.addColorStop(1, look.c);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(8, 8, 10, 0.62)';
      ctx.stroke();

      // Kilau sisi atas.
      if (look.highlight) {
        ctx.beginPath();
        pts.forEach((pt, i) => {
          const x = pt.x + pt.nx * pt.half * 0.45;
          const y = pt.y + pt.ny * pt.half * 0.45;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = look.highlight;
        ctx.lineWidth = 1.7;
        ctx.stroke();
      }

      // Cincin aksen (bambu: ikatan; standar: biru; profesional: emas).
      [0.34, 0.52, 0.7].forEach((u) => {
        const pt = pts[Math.round(u * N)];
        ctx.beginPath();
        ctx.moveTo(pt.x + pt.nx * (pt.half + 1.4), pt.y + pt.ny * (pt.half + 1.4));
        ctx.lineTo(pt.x - pt.nx * (pt.half + 1.4), pt.y - pt.ny * (pt.half + 1.4));
        ctx.strokeStyle = look.accent;
        ctx.lineWidth = look.accentWidth || 3;
        ctx.stroke();
      });

      // Gulungan tali (reel) dekat pangkal.
      const rp = pts[Math.round(0.15 * N)];
      const rx = rp.x + 15;
      const ry = rp.y + 11;
      const rr = Math.max(11, Math.min(16, w * 0.036));
      ctx.save();
      ctx.translate(rx, ry);
      ctx.fillStyle = look.reelDark;
      ctx.strokeStyle = look.accent;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = look.reel;
      ctx.beginPath();
      ctx.arc(0, 0, rr * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = look.reelDark;
      ctx.lineWidth = 2;
      const ha = now * (reeling ? 0.03 : 0.006);
      ctx.beginPath();
      ctx.moveTo(Math.cos(ha) * rr * 0.5, Math.sin(ha) * rr * 0.5);
      ctx.lineTo(Math.cos(ha) * rr * 1.2, Math.sin(ha) * rr * 1.2);
      ctx.stroke();
      ctx.fillStyle = look.accent;
      ctx.beginPath();
      ctx.arc(Math.cos(ha) * rr * 1.2, Math.sin(ha) * rr * 1.2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Ring ujung joran.
      ctx.fillStyle = look.accent;
      ctx.strokeStyle = 'rgba(8, 8, 10, 0.7)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p2.x, p2.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };

    let lastNow = performance.now();

    const draw = (now) => {
      const dtMs = Math.min(50, Math.max(0, now - lastNow));
      lastNow = now;
      const dt = dtMs / 1000;
      const t = now / 1000;
      const ph = phaseRef.current;
      const f = fightRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, w, h);

      // --- riak halus di permukaan air (selalu bergerak)
      for (let i = 0; i < 7; i += 1) {
        const yy = h * (0.58 + i * 0.052) + Math.sin(t * 0.8 + i) * 3;
        const xx = w * (0.22 + ((i * 0.27) % 0.56)) + Math.sin(t * 0.55 + i * 1.9) * w * 0.06;
        const rw = w * (0.05 + (i % 3) * 0.025);
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.09 + (i % 2) * 0.05})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(xx, yy, rw, rw * 0.22, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const base = bobberBase(w, h, theme.anchor);
      const bobberR = Math.max(9, Math.min(14, w * 0.034));

      // --- posisi joran & ayunan halus ke kiri/tengah/kanan
      const leanTarget = ph === 'fight' ? (f.aim === 'left' ? -1 : f.aim === 'right' ? 1 : 0) : 0;
      f.lean += (leanTarget - f.lean) * Math.min(1, dt * 10);
      const bad = ph === 'fight' && (!f.dirOk || !f.inZone);
      const amp = bad ? 4.4 : 2.2;
      const reeling = ph === 'fight' && now - (f.lastPulse || 0) < 140;
      const shakeX =
        ph === 'fight' ? Math.sin(now * 0.065) * amp + (reeling ? Math.sin(now * 0.17) * 2.2 : 0) : 0;
      const shakeY = ph === 'fight' ? Math.cos(now * 0.083) * amp * 0.7 : 0;
      const tipX = w * 0.55 + f.lean * w * 0.21 + shakeX;
      const tipY = h * 0.41 - Math.abs(f.lean) * h * 0.02 + shakeY;
      const buttX = w * 0.73;
      const buttY = h + 34;

      // --- posisi pelampung
      let bobberX = base.x;
      let bobberY = base.y + Math.sin(t * 2.2) * 3;
      const bobberVisible = ph === 'waiting' || ph === 'fight';

      if (ph === 'waiting') {
        const p = clamp((now - castAtRef.current) / CAST_ANIM_MS, 0, 1);
        if (p < 1) {
          const e = p * p * (3 - 2 * p);
          bobberX = w * 0.55 + (base.x - w * 0.55) * e;
          bobberY = h * 0.41 + (base.y - h * 0.41) * e - Math.sin(e * Math.PI) * h * 0.14;
        } else {
          if (!landedRef.current) {
            landedRef.current = true;
            flashRef.current = now;
            spawnRipple(base.x, base.y + 4, Math.max(46, w * 0.12), 650);
            spawnSplash(base.x, base.y - 2, 10, 0.75);
          }
          bobberX = base.x + Math.sin(t * 1.4) * 5;
          bobberY = base.y + Math.sin(t * 2.3) * 3;
        }
      } else if (ph === 'fight') {
        bobberX = base.x + f.fishNorm * w * 0.075 + Math.sin(t * 11) * 1.6;
        bobberY = base.y + 7 + Math.sin(t * 13) * 2.4 - (reeling ? 3 : 0);
      }

      // --- siluet ikan di dalam air saat tarik-menarik (bergerak jelas kiri/kanan)
      if (ph === 'fight') {
        const fx = base.x + f.fishNorm * w * 0.25;
        const fy = Math.min(h * 0.82, base.y + h * 0.065) + Math.sin(t * 3.1) * 3.5;
        const len = Math.max(46, Math.min(80, w * 0.145));
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(f.fishDir, 1);
        const wig = Math.sin(now * 0.02) * 0.35;
        ctx.fillStyle = 'rgba(4, 22, 34, 0.62)';
        ctx.strokeStyle =
          f.dirOk && f.inZone ? 'rgba(140, 255, 200, 0.65)' : 'rgba(170, 235, 255, 0.38)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(len * 0.5, 0);
        ctx.quadraticCurveTo(len * 0.15, -len * 0.26, -len * 0.26, -len * 0.1);
        ctx.quadraticCurveTo(-len * 0.42, 0, -len * 0.26, len * 0.1);
        ctx.quadraticCurveTo(len * 0.15, len * 0.26, len * 0.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-len * 0.24, 0);
        ctx.lineTo(-len * 0.52, -len * 0.2 + wig * len * 0.2);
        ctx.lineTo(-len * 0.46, wig * len * 0.1);
        ctx.lineTo(-len * 0.52, len * 0.2 + wig * len * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-len * 0.05, -len * 0.2);
        ctx.lineTo(len * 0.08, -len * 0.36);
        ctx.lineTo(len * 0.2, -len * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(230, 250, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(len * 0.3, -len * 0.05, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // --- riak yang sedang membesar
      for (const r of ripplesRef.current) {
        r.age += dtMs;
      }
      for (const r of ripplesRef.current) {
        const k = r.age / r.life;
        if (k >= 1) continue;
        const rad = r.maxR * (0.25 + 0.75 * (1 - Math.pow(1 - k, 2)));
        ctx.strokeStyle = `rgba(235, 252, 255, ${0.55 * (1 - k)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, rad, rad * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ripplesRef.current = ripplesRef.current.filter((r) => r.age < r.life);

      // --- cincin di sekitar pelampung
      if (bobberVisible) {
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = 'rgba(240, 252, 255, 0.4)';
        ctx.beginPath();
        ctx.ellipse(
          bobberX,
          bobberY + bobberR * 0.62,
          bobberR * 2.1 + Math.sin(t * 3) * 2,
          bobberR * 0.62,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.ellipse(
          bobberX,
          bobberY + bobberR * 0.62,
          bobberR * 3.2 + Math.sin(t * 3 + 1) * 3,
          bobberR * 0.95,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // --- kilatan riak besar saat pelampung mendarat / ikan menyambar
      const flashAge = (now - flashRef.current) / 700;
      if (flashAge >= 0 && flashAge < 1) {
        const rad = w * 0.06 + flashAge * w * 0.22;
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 * (1 - flashAge)})`;
        ctx.lineWidth = 4 * (1 - flashAge) + 1;
        ctx.beginPath();
        ctx.ellipse(base.x, base.y + 5, rad, rad * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // --- tali pancing
      if (bobberVisible) {
        const lineEndY = bobberY - bobberR * 2.15;
        ctx.strokeStyle = 'rgba(248, 252, 255, 0.86)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        const lineCx = (tipX + bobberX) / 2 - f.lean * 8;
        const lineCy =
          (tipY + lineEndY) / 2 + (ph === 'fight' ? 8 : 26 + Math.sin(t * 1.8) * 3);
        ctx.quadraticCurveTo(lineCx, lineCy, bobberX, lineEndY);
        ctx.stroke();
      }

      // --- pelampung merah-putih
      if (bobberVisible) {
        ctx.save();
        ctx.translate(bobberX, bobberY);
        ctx.strokeStyle = '#2a1710';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -bobberR);
        ctx.lineTo(0, -bobberR * 2.2);
        ctx.stroke();
        ctx.fillStyle = '#ff5a4a';
        ctx.beginPath();
        ctx.arc(0, -bobberR * 2.2, 2.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, bobberR, 0, Math.PI * 2);
        ctx.fillStyle = '#fbf6ea';
        ctx.fill();
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, bobberR, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = '#e5392c';
        ctx.fillRect(-bobberR, -bobberR, bobberR * 2, bobberR);
        ctx.restore();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#3a1c14';
        ctx.beginPath();
        ctx.arc(0, 0, bobberR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // --- joran pancing (melengkung & bergetar)
      const bend = ph === 'fight' ? 24 + Math.sin(t * 9) * 4 : ph === 'waiting' ? 10 : 14;
      const ctrlX = (buttX + tipX) / 2 + f.lean * 26;
      const ctrlY = (buttY + tipY) / 2 + 50 + bend;
      drawRodPoly(
        { x: buttX, y: buttY },
        { x: ctrlX, y: ctrlY },
        { x: tipX, y: tipY },
        lookRef.current,
        now,
        reeling
      );

      // --- partikel cipratan air
      const parts = particlesRef.current;
      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const p = parts[i];
        p.life -= dt;
        if (p.life <= 0) {
          parts.splice(i, 1);
          continue;
        }
        p.vy += 620 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const a = clamp(p.life / p.max, 0, 1);
        ctx.fillStyle = `rgba(232, 251, 255, ${a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.6, p.size * (0.4 + a * 0.6)), 0, Math.PI * 2);
        ctx.fill();
      }

      // --- panah arah ikan besar di atas air saat tarik-menarik
      if (ph === 'fight') {
        const ax = base.x + f.fishNorm * w * 0.25;
        const ay = Math.max(h * 0.28, base.y - h * 0.155 + Math.sin(t * 4.2) * 3);
        const size = Math.max(20, Math.min(30, w * 0.062));
        ctx.save();
        ctx.translate(ax, ay);
        ctx.scale(f.fishDir, 1);
        ctx.globalAlpha = 0.62 + 0.38 * Math.abs(Math.sin(now * 0.006));
        ctx.strokeStyle = 'rgba(24, 10, 2, 0.82)';
        ctx.fillStyle = '#ffd166';
        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        for (let k = 0; k < 2; k += 1) {
          const off = -size * 1.15 - k * size * 0.62 + ((now / 1000) * 1.8 % 1) * size * 0.5;
          ctx.beginPath();
          ctx.moveTo(off - size * 0.34, -size * 0.5);
          ctx.lineTo(off + size * 0.2, 0);
          ctx.lineTo(off - size * 0.34, size * 0.5);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(size * 0.25, -size * 0.72);
        ctx.lineTo(size * 1.15, 0);
        ctx.lineTo(size * 0.25, size * 0.72);
        ctx.lineTo(size * 0.42, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [theme, spawnRipple, spawnSplash]);

  const mainLabel = phase === 'idle' ? 'LEMPAR' : phase === 'waiting' ? 'TUNGGU…' : 'LEMPAR LAGI';
  const zoneW = rodInfo.sweetSpot;
  const hi = 50 + zoneW / 2;
  const fishLabel = fishDir === 1 ? 'KE KANAN →' : '← KE KIRI';
  const opposite = fishDir === 1 ? '◀ KIRI' : 'KANAN ▶';

  return (
    <div
      className={`fishing zone-${zoneId}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Memancing di ${theme.label}`}
    >
      <img
        ref={bgRef}
        className="fishing-bg"
        src={theme.bg}
        alt=""
        draggable="false"
        onLoad={() => setBgStatus('ok')}
        onError={() => setBgStatus('error')}
      />
      {bgStatus !== 'ok' && (
        <div className="fishing-loading" role="status" aria-live="polite">
          {bgStatus === 'loading' ? (
            <>
              <span className="asset-spinner" aria-hidden="true" />
              <span>Memuat {theme.label}...</span>
            </>
          ) : (
            <span>Gagal memuat latar {theme.label}</span>
          )}
        </div>
      )}
      <canvas ref={canvasRef} className="fishing-canvas" />

      <div className="fishing-top">
        <button type="button" className="fishing-back" onClick={onClose}>
          ‹ Kembali
        </button>
        <span className="fishing-status">
          {theme.label} · Tas {bagCount}/{levelTas}
        </span>
      </div>

      {phase === 'fight' && (
        <>
          <div className="fight-layer">
            <div className="fight-progress">
              <div className="fight-progress-head">
                <span>PROGRES TANGKAPAN</span>
                <b ref={progressPctRef} className="fight-pct">
                  30%
                </b>
              </div>
              <div ref={progressTrackRef} className="progress-track">
                <div ref={progressFillRef} className="progress-fill" style={{ width: '30%' }} />
              </div>
              <div className="fight-rod-name">
                {rodInfo.nama} · Zona hijau {rodInfo.sweetSpot}%
              </div>
            </div>

            <div className={`fish-dir ${fishDir === 1 ? 'right' : 'left'}`} aria-live="polite">
              <span>IKAN BERENANG</span>
              <strong>{fishLabel}</strong>
              <small>Lawan arah: {opposite}</small>
            </div>

            {warning && (
              <div key={warning} className="fight-warning" role="alert">
                {warning}
              </div>
            )}

            <div className="power-wrap">
              <span className="power-label">KEKUATAN</span>
              <div className="power-track" aria-label="Bar kekuatan">
                <div className="power-red" style={{ height: `${100 - hi}%` }} />
                <div
                  className="power-green"
                  style={{ top: `${100 - hi}%`, height: `${zoneW}%` }}
                />
                <div ref={powerFillRef} className="power-fill in" style={{ height: '50%' }} />
              </div>
              <span className="power-hint">HIJAU</span>
            </div>
          </div>

          <div className="fight-controls">
            <div className="dir-pad" role="group" aria-label="Arah joran">
              <button
                type="button"
                className={`dir-btn ${aim === 'left' ? 'on' : ''}`}
                data-nosfx
                {...press(() => chooseAim('left'))}
              >
                ◀ KIRI
              </button>
              <button
                type="button"
                className={`dir-btn ${aim === 'right' ? 'on' : ''}`}
                data-nosfx
                {...press(() => chooseAim('right'))}
              >
                KANAN ▶
              </button>
            </div>
            <button type="button" className="tarik-btn" data-nosfx {...press(tapPower)}>
              TARIK!
              <small>TAP CEPAT</small>
            </button>
          </div>
        </>
      )}

      {(phase === 'idle' || phase === 'waiting' || phase === 'escaped') && (
        <div className="fishing-bottom">
          {phase === 'idle' && <p className="fishing-hint">Siap memancing? Lempar pelampungmu!</p>}
          {phase === 'waiting' && (
            <p className="fishing-hint">Pelampung bergoyang tenang… tunggu tarikan!</p>
          )}
          {phase === 'escaped' && (
            <p className="fishing-hint miss-hint">Ikan lepas! Coba lempar lagi.</p>
          )}
          <button
            type="button"
            className="fishing-btn cast"
            data-nosfx
            onClick={startCast}
            disabled={phase === 'waiting'}
          >
            {mainLabel}
          </button>
        </div>
      )}

      {phase === 'caught' && caught && (
        <div className="catch-overlay" role="dialog" aria-modal="true" aria-label="Kartu tangkapan">
          <div className="catch-card">
            <div className="catch-kicker">IKAN TERTANGKAP</div>
            <div
              className="catch-img"
              style={{ '--rarity-glow': RARITY[caught.fish.rarity]?.glow || 'rgba(255,255,255,.25)' }}
            >
              {caught.isNew && <span className="new-badge">✨ BARU! ✨</span>}
              <img src={caught.fish.image} alt={caught.fish.nama} draggable="false" />
            </div>
            <h2>{caught.fish.nama}</h2>
            <span
              className={`rarity-badge ${caught.fish.rarity.toLowerCase()}`}
              style={{ '--rarity-color': RARITY[caught.fish.rarity]?.color }}
            >
              {rarityLabel(caught.fish.rarity)}
            </span>

            <div className="catch-stats">
              <div>
                <span>Berat</span>
                <b>{formatBerat(caught.berat)}</b>
              </div>
              <div>
                <span>Harga jual</span>
                <b>
                  <CoinIcon size={14} />
                  {formatKoin(caught.harga)}
                </b>
              </div>
            </div>

            <p className={`catch-note ${full ? 'warn' : ''}`}>
              {full
                ? 'Tas penuh! Jual ikanmu di Toko Kucing di Sungai.'
                : 'Ikan masuk ke Tas dan tercatat di Fishpedia.'}
            </p>

            <div className="catch-actions">
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  flushPedia();
                  onClose();
                }}
              >
                Kembali
              </button>
              <button type="button" className="btn primary" data-nosfx onClick={startCast} disabled={full}>
                Lempar Lagi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
