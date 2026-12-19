export const TAS_MAX = 10;
export const AQUARIUM_MAX = 10;
export const BUS_COST = 150;
export const KAPAL_COST = 1500;

// Harga akuarium: Lv 1 gratis, Lv 2 = 95.000, Lv 3 = 195.000, ... Lv 10 = 895.000 koin.
export const AQUARIUM_COST = {
  1: 0,
  2: 95000,
  3: 195000,
  4: 295000,
  5: 395000,
  6: 495000,
  7: 595000,
  8: 695000,
  9: 795000,
  10: 895000,
};

// Biaya untuk membeli/menaikkan akuarium dari level sekarang (0 = belum punya).
export function aquariumCost(level) {
  const cur = Number.isFinite(level) ? Math.floor(level) : 0;
  if (cur < 0 || cur >= AQUARIUM_MAX) return null;
  return AQUARIUM_COST[cur + 1] ?? null;
}

// Harga upgrade dari level sekarang ke level berikutnya.
export const UPGRADE_COST = {
  2: 500,
  3: 1000,
  4: 1500,
  5: 3000,
  6: 5000,
  7: 9000,
  8: 15000,
  9: 49000,
  10: 100000,
};

export function upgradeCost(level) {
  if (!Number.isFinite(level) || level < 1 || level >= TAS_MAX) return null;
  return UPGRADE_COST[level + 1] ?? null;
}

export function formatKoin(n) {
  return Math.round(Number(n) || 0).toLocaleString('id-ID');
}

// Tiga pancingan di Toko Kucing. sweetSpot = lebar zona hijau Power Bar (persen).
export const RODS = [
  { id: 'bambu', nama: 'Pancingan Bambu', harga: 0, sweetSpot: 20, info: 'Gratis (Bawaan)' },
  { id: 'standar', nama: 'Pancingan Standar', harga: 1500, sweetSpot: 35, info: '1.500 Koin' },
  { id: 'profesional', nama: 'Pancingan Profesional', harga: 23000, sweetSpot: 52, info: '23.000 Koin' },
];

export const DEFAULT_ROD = 'bambu';

export function getRod(id) {
  return RODS.find((rod) => rod.id === id) || RODS[0];
}

const KEY = 'pancing.profile.v1';

export function defaultProfile() {
  return {
    name: '',
    coins: 0,
    levelTas: 1,
    isiTas: [],
    fishpedia: {},
    rods: [DEFAULT_ROD],
    rod: DEFAULT_ROD,
    levelAkuarium: 0,
    isiAkuarium: [],
    placedAquarium: null,
  };
}

function cleanPlacedAquarium(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!['sungai', 'pantai', 'laut'].includes(raw.zone)) return null;
  const x = Number(raw.x);
  const y = Number(raw.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { zone: raw.zone, x, y };
}

export function normalizeProfile(saved) {
  const base = defaultProfile();
  if (!saved || typeof saved !== 'object') return base;
  const levelTas = Math.min(TAS_MAX, Math.max(1, Number(saved.levelTas) || 1));
    // Buang data unlock lama; transportasi sekarang bayar per pergi.
    const { unlockedBus: _unlockedBus, unlockedKapal: _unlockedKapal, ...rest } = saved;
    const owned = Array.isArray(saved.rods)
      ? RODS.filter((rod) => rod.id === DEFAULT_ROD || saved.rods.includes(rod.id)).map((rod) => rod.id)
      : [DEFAULT_ROD];
    const rod = owned.includes(saved.rod) ? saved.rod : DEFAULT_ROD;
    const levelAkuarium = Math.min(
      AQUARIUM_MAX,
      Math.max(0, Math.floor(Number(saved.levelAkuarium) || 0))
    );
    const placedAquarium = levelAkuarium >= 1 ? cleanPlacedAquarium(saved.placedAquarium) : null;
    return {
      ...base,
      ...rest,
      coins: Number.isFinite(saved.coins) ? Math.max(0, saved.coins) : 0,
      levelTas,
      isiTas: Array.isArray(saved.isiTas) ? saved.isiTas.slice(0, levelTas) : [],
      fishpedia: saved.fishpedia && typeof saved.fishpedia === 'object' ? saved.fishpedia : {},
      rods: owned,
      rod,
      levelAkuarium,
      isiAkuarium: Array.isArray(saved.isiAkuarium)
        ? saved.isiAkuarium.slice(0, levelAkuarium)
        : [],
      placedAquarium,
    };
}

export function loadProfile() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultProfile();
    return normalizeProfile(JSON.parse(raw));
  } catch {
    return defaultProfile();
  }
}

// Data yang ikut dipindahkan saat Backup / Pindah Data.
const BACKUP_FIELDS = [
  'name',
  'coins',
  'levelTas',
  'isiTas',
  'fishpedia',
  'rods',
  'rod',
  'levelAkuarium',
  'isiAkuarium',
  'placedAquarium',
];

// Profil -> kode Base64 pendek yang bisa disalin pemain.
export function encodeSaveCode(profile) {
  const data = {};
  for (const k of BACKUP_FIELDS) data[k] = profile?.[k];
  return btoa(unescape(encodeURIComponent(JSON.stringify(data))));
}

// Kode Base64 -> profil bersih. Kembalikan null bila kode tidak valid.
export function decodeSaveCode(code) {
  try {
    const raw = String(code || '').replace(/\s+/g, '');
    if (!raw) return null;
    const json = decodeURIComponent(escape(atob(raw)));
    const data = JSON.parse(json);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    if (typeof data.coins !== 'number' || !Number.isFinite(data.coins)) return null;
    if (!data.fishpedia || typeof data.fishpedia !== 'object' || Array.isArray(data.fishpedia)) {
      return null;
    }
    return normalizeProfile(data);
  } catch {
    return null;
  }
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    /* localStorage bisa diblokir; abaikan */
  }
}

// Hapus semua data game di localStorage lalu kembalikan profil awal yang bersih.
// Nama pemain dipertahankan supaya lobi dan label pemain tetap berfungsi.
export function resetProfile(keepName = '') {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith('pancing.')) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
    localStorage.removeItem(KEY);
  } catch {
    /* localStorage bisa diblokir; abaikan */
  }
  return {
    ...defaultProfile(),
    name: keepName || '',
    coins: 0,
    levelTas: 1,
    isiTas: [],
    fishpedia: {},
    rods: [DEFAULT_ROD],
    rod: DEFAULT_ROD,
    unlockedBus: false,
    unlockedKapal: false,
  };
}
