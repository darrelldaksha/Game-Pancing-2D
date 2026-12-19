// Antrean prioritas bertahap untuk aset gambar.
// Tahap 1 (langsung): peta Sungai + spritesheet karakter.
// Tahap 2 (setelah 500ms, satu per satu): FPP Sungai + ikan zona Sungai
//   (hasil ekstrak GMancing_Ikan-Ikan—1 & —4).
// Tahap 3 (latar belakang, satu per satu): peta Pantai/Laut, FPP Pantai/Laut,
//   dan ikan zona Pantai/Laut (GMancing_Ikan-Ikan—2, 3, 5, 6, 7, 8).
// Permintaan on-demand (Naik Bus/Kapal, Fishpedia, memancing) masuk ke antrean
// prioritas dan didahulukan tanpa menunggu antrean latar belakang selesai.
import { FISH_LIST } from './fishData.js';
import { MAPS } from './maps.js';
import { SPRITE_URL, prepareSheet } from './sprites.js';

export const FPP_URLS = {
  sungai: '/bg/sungai.jpg',
  pantai: '/bg/pantai.jpg',
  laut: '/bg/laut.jpg',
};

const records = new Map();
const listeners = new Set();
let priorityQueue = [];
let bgQueue = [];
let busy = false;
let started = false;
let stage2Scheduled = false;

function register(key, url, kind) {
  if (!records.has(key)) {
    records.set(key, {
      key,
      url,
      kind,
      status: 'idle', // idle | loading | loaded | error
      img: null,
      processed: false,
      sheet: null,
    });
  }
  return records.get(key);
}

// Daftarkan semua aset yang dikenal (belum dimuat).
for (const map of Object.values(MAPS)) register(`map:${map.id}`, map.image, 'map');
register('sheet', SPRITE_URL, 'sheet');
for (const [zone, url] of Object.entries(FPP_URLS)) register(`fpp:${zone}`, url, 'fpp');
const fishKey = (id) => `fish:${id}`;
for (const f of FISH_LIST) register(fishKey(f.id), f.image, 'fish');

const fishKeysByZone = (zone) =>
  FISH_LIST.filter((f) => f.zone === zone).map((f) => fishKey(f.id));

function emit() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      /* abaikan error pendengar */
    }
  }
}

export function subscribeAssets(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getAssetImage(key) {
  const rec = records.get(key);
  return rec && rec.status === 'loaded' ? rec.img : null;
}

export function getAssetStatus(key) {
  const rec = records.get(key);
  return rec ? rec.status : 'idle';
}

// Spritesheet yang sudah siap digambar (setelah diproses di Offscreen Canvas).
export function getSheet() {
  const rec = records.get('sheet');
  return rec && rec.processed ? rec.sheet : null;
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Jalankan pemrosesan berat saat browser senggang; jatuh ke setTimeout 50ms.
function runIdle(fn, timeout = 900) {
  return new Promise((resolve) => {
    const run = () => resolve(fn());
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(run, { timeout });
    } else {
      setTimeout(run, 50);
    }
  });
}

function loadImage(rec) {
  return new Promise((resolve) => {
    if (rec.status === 'loaded' && rec.img) {
      resolve(true);
      return;
    }
    rec.status = 'loading';
    const img = new Image();
    img.decoding = 'async';
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      if (ok && img.naturalWidth > 0) {
        rec.img = img;
        rec.status = 'loaded';
      } else {
        rec.status = 'error';
      }
      emit();
      resolve(rec.status === 'loaded');
    };
    img.onload = () => finish(true);
    img.onerror = () => finish(false);
    img.src = rec.url;
  });
}

// Proses spritesheet di Offscreen Canvas satu per satu, di luar frame game.
async function processSheet(rec) {
  if (rec.processed) return;
  await delay(50);
  await runIdle(() => {
    try {
      rec.sheet = prepareSheet(rec.img);
    } catch {
      rec.sheet = rec.img;
    }
    rec.processed = true;
    emit();
    maybeStartStage2();
  });
}

function isDoneOrActive(key) {
  const rec = records.get(key);
  return !rec || rec.status === 'loaded' || rec.status === 'loading' || rec.status === 'error';
}

// Masukkan aset ke antrean prioritas paling depan (urutan dipertahankan).
export function prioritize(keys) {
  const fresh = [];
  for (const key of keys) {
    if (!records.has(key)) continue;
    if (isDoneOrActive(key)) continue;
    if (fresh.includes(key)) continue;
    fresh.push(key);
  }
  if (!fresh.length) return;
  const set = new Set(fresh);
  priorityQueue = [...fresh, ...priorityQueue.filter((k) => !set.has(k))];
  bgQueue = bgQueue.filter((k) => !set.has(k));
  pump();
}

// Prioritas on-demand untuk pindah zona (Naik Bus / Naik Kapal).
export function prioritizeZone(zoneId) {
  if (!MAPS[zoneId]) return;
  prioritize([`map:${zoneId}`, `fpp:${zoneId}`, ...fishKeysByZone(zoneId)]);
}

// Prioritas on-demand untuk Fishpedia / melihat ikan suatu zona.
export function prioritizeFishZone(zoneId) {
  prioritize(fishKeysByZone(zoneId));
}

export function prioritizeFpp(zoneId) {
  if (FPP_URLS[zoneId]) prioritize([`fpp:${zoneId}`]);
}

async function pump() {
  if (busy) return;
  busy = true;
  try {
    while (priorityQueue.length || bgQueue.length) {
      const key = priorityQueue.length ? priorityQueue.shift() : bgQueue.shift();
      const rec = records.get(key);
      if (!rec || rec.status !== 'idle') continue;
      const ok = await loadImage(rec);
      if (ok && key === 'sheet') await processSheet(rec);
      if (key === 'map:sungai' || key === 'sheet') maybeStartStage2();
      if (priorityQueue.length || bgQueue.length) await delay(50);
    }
  } finally {
    busy = false;
  }
}

// Setelah peta Sungai + karakter tampil dan bisa dimainkan, tunggu ~500ms
// lalu antrekan tahap 2 dan tahap 3 secara berurutan.
function maybeStartStage2() {
  if (stage2Scheduled || !started) return;
  const map = records.get('map:sungai');
  const sheet = records.get('sheet');
  const mapDone = map && (map.status === 'loaded' || map.status === 'error');
  const sheetDone = sheet && (sheet.processed || sheet.status === 'error');
  if (!mapDone || !sheetDone) return;
  stage2Scheduled = true;
  setTimeout(() => {
    bgQueue = [
      ...bgQueue,
      'fpp:sungai',
      ...fishKeysByZone('sungai'),
      'map:pantai',
      'map:laut',
      'fpp:pantai',
      'fpp:laut',
      ...fishKeysByZone('pantai'),
      ...fishKeysByZone('laut'),
    ].filter((k, i, arr) => arr.indexOf(k) === i && !isDoneOrActive(k));
    pump();
  }, 500);
}

// Tahap 1: hanya peta Sungai dan spritesheet karakter yang langsung dimuat.
export function startAssetQueue() {
  if (started) return;
  started = true;
  const map = records.get('map:sungai');
  const sheet = records.get('sheet');
  loadImage(map).then(() => maybeStartStage2());
  loadImage(sheet).then((ok) => {
    if (ok) processSheet(sheet);
    else maybeStartStage2();
  });
}
