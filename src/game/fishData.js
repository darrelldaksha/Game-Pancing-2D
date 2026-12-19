// Database 60 ikan (10 sungai, 20 pantai, 30 laut), drop rate, dan rumus harga jual.
export const ZONES = [
  { id: 'sungai', label: 'Sungai' },
  { id: 'pantai', label: 'Pantai' },
  { id: 'laut', label: 'Laut' },
];

// Kunci kelangkaan tetap memakai nama Inggris agar data lama & P2P tetap cocok.
// Label, warna, dan sebutan di UI memakai bahasa Indonesia.
export const RARITY = {
  Common: { label: 'Biasa', color: '#8A8A8A', glow: 'rgba(138, 138, 138, 0.4)' },
  Uncommon: { label: 'Tidak Biasa', color: '#22C55E', glow: 'rgba(34, 197, 94, 0.45)' },
  Rare: { label: 'Langka', color: '#3B82F6', glow: 'rgba(59, 130, 246, 0.5)' },
  Epic: { label: 'Epik', color: '#A855F7', glow: 'rgba(168, 85, 247, 0.55)' },
  Legendary: { label: 'Legendaris', color: '#F59E0B', glow: 'rgba(245, 158, 11, 0.6)' },
};

export function rarityLabel(rarity) {
  return RARITY[rarity]?.label || 'Biasa';
}

export function rarityColor(rarity) {
  return RARITY[rarity]?.color || RARITY.Common.color;
}

// Peluang tiap kelangkaan per zona (persen). Ikan satu kelangkaan dipilih acak merata.
export const DROP_RATES = [
  { rarity: 'Common', chance: 55 },
  { rarity: 'Uncommon', chance: 28 },
  { rarity: 'Rare', chance: 12 },
  { rarity: 'Epic', chance: 4 },
  { rarity: 'Legendary', chance: 1 },
];

const img = (id) => `/fish/${id}.png`;

export const FISH_LIST = [
  /* ------------------------------------------------------------- sungai 1-10 */
  { id: 'arwana', nama: 'Arwana', zone: 'sungai', rarity: 'Legendary', beratMin: 2, beratMaks: 5, hargaDasar: 500, warna: '#ffb347', image: img('arwana') },
  { id: 'belida', nama: 'Belida', zone: 'sungai', rarity: 'Epic', beratMin: 3, beratMaks: 8, hargaDasar: 300, warna: '#b8c9d9', image: img('belida') },
  { id: 'baung', nama: 'Baung', zone: 'sungai', rarity: 'Rare', beratMin: 2, beratMaks: 6, hargaDasar: 180, warna: '#a58f7a', image: img('baung') },
  { id: 'gurame', nama: 'Gurame', zone: 'sungai', rarity: 'Rare', beratMin: 1.5, beratMaks: 5, hargaDasar: 150, warna: '#e2a84b', image: img('gurame') },
  { id: 'gabus', nama: 'Gabus', zone: 'sungai', rarity: 'Uncommon', beratMin: 1, beratMaks: 4, hargaDasar: 90, warna: '#8f9c62', image: img('gabus') },
  { id: 'patin', nama: 'Patin', zone: 'sungai', rarity: 'Uncommon', beratMin: 1, beratMaks: 3.5, hargaDasar: 75, warna: '#c2c9d1', image: img('patin') },
  { id: 'ikan-mas', nama: 'Ikan Mas', zone: 'sungai', rarity: 'Uncommon', beratMin: 0.8, beratMaks: 3, hargaDasar: 60, warna: '#f2a33c', image: img('ikan-mas') },
  { id: 'lele', nama: 'Lele', zone: 'sungai', rarity: 'Common', beratMin: 0.5, beratMaks: 2, hargaDasar: 35, warna: '#8a7562', image: img('lele') },
  { id: 'nila', nama: 'Nila', zone: 'sungai', rarity: 'Common', beratMin: 0.3, beratMaks: 1.5, hargaDasar: 25, warna: '#7fb7c9', image: img('nila') },
  { id: 'betok', nama: 'Betok', zone: 'sungai', rarity: 'Common', beratMin: 0.1, beratMaks: 0.5, hargaDasar: 15, warna: '#9a9b58', image: img('betok') },

  /* ------------------------------------------------------------- pantai 1-10 */
  { id: 'kerapu', nama: 'Kerapu', zone: 'pantai', rarity: 'Legendary', beratMin: 10, beratMaks: 30, hargaDasar: 1500, warna: '#c49a6c', image: img('kerapu') },
  { id: 'kakap-putih', nama: 'Kakap Putih', zone: 'pantai', rarity: 'Epic', beratMin: 5, beratMaks: 15, hargaDasar: 950, warna: '#d7dde3', image: img('kakap-putih') },
  { id: 'ikan-pari', nama: 'Ikan Pari', zone: 'pantai', rarity: 'Rare', beratMin: 8, beratMaks: 25, hargaDasar: 600, warna: '#b48a66', image: img('ikan-pari') },
  { id: 'senangin', nama: 'Senangin', zone: 'pantai', rarity: 'Rare', beratMin: 3, beratMaks: 10, hargaDasar: 480, warna: '#cfd7dd', image: img('senangin') },
  { id: 'bawal-putih', nama: 'Bawal Putih', zone: 'pantai', rarity: 'Uncommon', beratMin: 1, beratMaks: 4, hargaDasar: 300, warna: '#e2e7ec', image: img('bawal-putih') },
  { id: 'baronang', nama: 'Baronang', zone: 'pantai', rarity: 'Uncommon', beratMin: 0.5, beratMaks: 2, hargaDasar: 220, warna: '#c9b36a', image: img('baronang') },
  { id: 'sembilang', nama: 'Sembilang', zone: 'pantai', rarity: 'Uncommon', beratMin: 1, beratMaks: 3.5, hargaDasar: 180, warna: '#a08a72', image: img('sembilang') },
  { id: 'bandeng', nama: 'Bandeng', zone: 'pantai', rarity: 'Common', beratMin: 0.8, beratMaks: 2.5, hargaDasar: 110, warna: '#c9d4dc', image: img('bandeng') },
  { id: 'kembung', nama: 'Kembung', zone: 'pantai', rarity: 'Common', beratMin: 0.3, beratMaks: 1, hargaDasar: 80, warna: '#6fa8b8', image: img('kembung') },
  { id: 'belanak', nama: 'Belanak', zone: 'pantai', rarity: 'Common', beratMin: 0.3, beratMaks: 1.2, hargaDasar: 60, warna: '#b9c9d1', image: img('belanak') },

  /* ------------------------------------------------------- pantai 11-20 (baru) */
  { id: 'napoleon', nama: 'Ikan Napoleon', zone: 'pantai', rarity: 'Legendary', beratMin: 15, beratMaks: 45, hargaDasar: 1650, warna: '#3fa58a', image: img('napoleon') },
  { id: 'kuwei-gerong', nama: 'Kuwei Gerong', zone: 'pantai', rarity: 'Epic', beratMin: 8, beratMaks: 25, hargaDasar: 1050, warna: '#a9b7c4', image: img('kuwei-gerong') },
  { id: 'barakuda', nama: 'Barakuda', zone: 'pantai', rarity: 'Epic', beratMin: 6, beratMaks: 18, hargaDasar: 900, warna: '#9fb0bd', image: img('barakuda') },
  { id: 'kakatua', nama: 'Ikan Kakatua', zone: 'pantai', rarity: 'Rare', beratMin: 2, beratMaks: 7, hargaDasar: 550, warna: '#3fb7a8', image: img('kakatua') },
  { id: 'kudu-kudu', nama: 'Ikan Kudu-kudu', zone: 'pantai', rarity: 'Rare', beratMin: 1.5, beratMaks: 5, hargaDasar: 460, warna: '#a06b3c', image: img('kudu-kudu') },
  { id: 'ekor-kuning', nama: 'Ikan Ekor Kuning', zone: 'pantai', rarity: 'Uncommon', beratMin: 0.8, beratMaks: 3, hargaDasar: 260, warna: '#e6c84a', image: img('ekor-kuning') },
  { id: 'kurisi', nama: 'Ikan Kurisi', zone: 'pantai', rarity: 'Uncommon', beratMin: 0.5, beratMaks: 2, hargaDasar: 200, warna: '#f29b7e', image: img('kurisi') },
  { id: 'selar', nama: 'Ikan Selar', zone: 'pantai', rarity: 'Common', beratMin: 0.3, beratMaks: 1, hargaDasar: 95, warna: '#b9c48a', image: img('selar') },
  { id: 'peperek', nama: 'Ikan Peperek', zone: 'pantai', rarity: 'Common', beratMin: 0.2, beratMaks: 0.8, hargaDasar: 75, warna: '#b6bec4', image: img('peperek') },
  { id: 'teri', nama: 'Ikan Teri', zone: 'pantai', rarity: 'Common', beratMin: 0.05, beratMaks: 0.2, hargaDasar: 50, warna: '#c9d2d8', image: img('teri') },

  /* --------------------------------------------------------------- laut 1-10 */
  { id: 'raja-laut', nama: 'Ikan Raja Laut', zone: 'laut', rarity: 'Legendary', beratMin: 40, beratMaks: 90, hargaDasar: 8000, warna: '#6f8fb3', image: img('raja-laut') },
  { id: 'tuna-sirip-biru', nama: 'Tuna Sirip Biru', zone: 'laut', rarity: 'Epic', beratMin: 100, beratMaks: 300, hargaDasar: 5000, warna: '#5b8fc9', image: img('tuna-sirip-biru') },
  { id: 'marlin-biru', nama: 'Marlin Biru', zone: 'laut', rarity: 'Rare', beratMin: 80, beratMaks: 250, hargaDasar: 3200, warna: '#4f86d9', image: img('marlin-biru') },
  { id: 'mola-mola', nama: 'Ikan Mola-mola', zone: 'laut', rarity: 'Rare', beratMin: 200, beratMaks: 1000, hargaDasar: 2800, warna: '#aebac2', image: img('mola-mola') },
  { id: 'hiu-martil', nama: 'Hiu Martil', zone: 'laut', rarity: 'Uncommon', beratMin: 100, beratMaks: 230, hargaDasar: 1800, warna: '#9aa5ad', image: img('hiu-martil') },
  { id: 'ikan-todak', nama: 'Ikan Todak', zone: 'laut', rarity: 'Uncommon', beratMin: 50, beratMaks: 150, hargaDasar: 1400, warna: '#8fa3ba', image: img('ikan-todak') },
  { id: 'ikan-layaran', nama: 'Ikan Layaran', zone: 'laut', rarity: 'Uncommon', beratMin: 30, beratMaks: 90, hargaDasar: 1100, warna: '#4f7fd0', image: img('ikan-layaran') },
  { id: 'lemadang', nama: 'Lemadang', zone: 'laut', rarity: 'Common', beratMin: 7, beratMaks: 20, hargaDasar: 600, warna: '#8fc38a', image: img('lemadang') },
  { id: 'tenggiri', nama: 'Tenggiri', zone: 'laut', rarity: 'Common', beratMin: 5, beratMaks: 15, hargaDasar: 400, warna: '#7fa9b8', image: img('tenggiri') },
  { id: 'kakap-merah', nama: 'Kakap Merah', zone: 'laut', rarity: 'Common', beratMin: 2, beratMaks: 8, hargaDasar: 250, warna: '#e86b5a', image: img('kakap-merah') },

  /* ---------------------------------------------------------- laut 11-30 (baru) */
  { id: 'oarfish', nama: 'Ikan Oarfish', zone: 'laut', rarity: 'Legendary', beratMin: 80, beratMaks: 200, hargaDasar: 9000, warna: '#c7d3dc', image: img('oarfish') },
  { id: 'pari-manta', nama: 'Pari Manta Raksasa', zone: 'laut', rarity: 'Legendary', beratMin: 150, beratMaks: 400, hargaDasar: 8500, warna: '#2f3a44', image: img('pari-manta') },
  { id: 'hiu-putih', nama: 'Hiu Putih', zone: 'laut', rarity: 'Epic', beratMin: 200, beratMaks: 600, hargaDasar: 5500, warna: '#8493a0', image: img('hiu-putih') },
  { id: 'tuna-sirip-kuning', nama: 'Tuna Sirip Kuning', zone: 'laut', rarity: 'Epic', beratMin: 60, beratMaks: 180, hargaDasar: 4800, warna: '#3f6fa8', image: img('tuna-sirip-kuning') },
  { id: 'marlin-hitam', nama: 'Marlin Hitam', zone: 'laut', rarity: 'Epic', beratMin: 100, beratMaks: 350, hargaDasar: 4500, warna: '#22364f', image: img('marlin-hitam') },
  { id: 'opah', nama: 'Ikan Opah', zone: 'laut', rarity: 'Epic', beratMin: 40, beratMaks: 100, hargaDasar: 4200, warna: '#e2533a', image: img('opah') },
  { id: 'hiu-macan', nama: 'Hiu Macan', zone: 'laut', rarity: 'Rare', beratMin: 150, beratMaks: 400, hargaDasar: 3300, warna: '#8a7a63', image: img('hiu-macan') },
  { id: 'wahoo', nama: 'Ikan Wahoo', zone: 'laut', rarity: 'Rare', beratMin: 15, beratMaks: 50, hargaDasar: 3000, warna: '#6d94b8', image: img('wahoo') },
  { id: 'tuna-gigi-anjing', nama: 'Tuna Gigi Anjing', zone: 'laut', rarity: 'Rare', beratMin: 25, beratMaks: 80, hargaDasar: 2700, warna: '#71808f', image: img('tuna-gigi-anjing') },
  { id: 'amberjack', nama: 'Ikan Amberjack', zone: 'laut', rarity: 'Rare', beratMin: 15, beratMaks: 45, hargaDasar: 2500, warna: '#b58a4a', image: img('amberjack') },
  { id: 'cakalang', nama: 'Ikan Cakalang', zone: 'laut', rarity: 'Uncommon', beratMin: 5, beratMaks: 18, hargaDasar: 1600, warna: '#3f5f86', image: img('cakalang') },
  { id: 'tongkol', nama: 'Ikan Tongkol', zone: 'laut', rarity: 'Uncommon', beratMin: 3, beratMaks: 12, hargaDasar: 1350, warna: '#5b7fa3', image: img('tongkol') },
  { id: 'alu-alu-laut', nama: 'Ikan Alu-alu Laut', zone: 'laut', rarity: 'Uncommon', beratMin: 8, beratMaks: 22, hargaDasar: 1200, warna: '#b4c0c8', image: img('alu-alu-laut') },
  { id: 'gindara', nama: 'Ikan Gindara', zone: 'laut', rarity: 'Uncommon', beratMin: 10, beratMaks: 30, hargaDasar: 1050, warna: '#3c3a3a', image: img('gindara') },
  { id: 'layang', nama: 'Ikan Layang', zone: 'laut', rarity: 'Common', beratMin: 0.5, beratMaks: 2, hargaDasar: 550, warna: '#8fb7a8', image: img('layang') },
  { id: 'sunglir', nama: 'Ikan Sunglir', zone: 'laut', rarity: 'Common', beratMin: 2, beratMaks: 7, hargaDasar: 480, warna: '#7fa9d6', image: img('sunglir') },
  { id: 'bawal-hitam', nama: 'Ikan Bawal Hitam', zone: 'laut', rarity: 'Common', beratMin: 1.5, beratMaks: 5, hargaDasar: 420, warna: '#3d4349', image: img('bawal-hitam') },
  { id: 'manyung', nama: 'Ikan Manyung', zone: 'laut', rarity: 'Common', beratMin: 2, beratMaks: 6, hargaDasar: 360, warna: '#8a8177', image: img('manyung') },
  { id: 'malalugis', nama: 'Ikan Malalugis', zone: 'laut', rarity: 'Common', beratMin: 1, beratMaks: 3.5, hargaDasar: 300, warna: '#6da5b0', image: img('malalugis') },
  { id: 'terbang', nama: 'Ikan Terbang', zone: 'laut', rarity: 'Common', beratMin: 0.3, beratMaks: 1, hargaDasar: 220, warna: '#6c8fb5', image: img('terbang') },
];

export const FISH = Object.fromEntries(FISH_LIST.map((f) => [f.id, f]));

export function getFishById(id) {
  return FISH[id] || null;
}

export function zoneLabel(zoneId) {
  const z = ZONES.find((item) => item.id === zoneId);
  return z ? z.label : 'Laut';
}

// Harga Akhir = round(HargaDasar * (1 + ((Berat - BeratMin) / (BeratMaks - BeratMin)) * 0,5))
export function hitungHarga(fish, berat) {
  const span = fish.beratMaks - fish.beratMin;
  const ratio = span > 0 ? Math.min(1, Math.max(0, (berat - fish.beratMin) / span)) : 0;
  return Math.round(fish.hargaDasar * (1 + ratio * 0.5));
}

export function rollRarity(rng = Math.random) {
  const r = rng() * 100;
  let acc = 0;
  for (const rate of DROP_RATES) {
    acc += rate.chance;
    if (r < acc) return rate.rarity;
  }
  return 'Legendary';
}

// Lempar ikan: kelangkaan diundi sesuai drop rate zona, lalu ikan dipilih
// merata dari semua ikan sekelangkaan di zona itu; berat acak.
export function rollFish(zoneId, rng = Math.random) {
  const pool = FISH_LIST.filter((f) => f.zone === zoneId);
  const rarity = rollRarity(rng);
  let candidates = pool.filter((f) => f.rarity === rarity);
  if (candidates.length === 0) candidates = pool;
  const fish = candidates[Math.min(candidates.length - 1, Math.floor(rng() * candidates.length))];
  const raw = fish.beratMin + rng() * (fish.beratMaks - fish.beratMin);
  const berat = Math.round(raw * 100) / 100;
  const harga = hitungHarga(fish, berat);
  return { fish, rarity, berat, harga };
}

const firstNumber = (...values) => {
  for (const v of values) {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
  }
  return null;
};

// Menerima item tas dalam bentuk apa pun yang wajar:
// string id ("nila"), item hasil tangkapan, atau data lama.
export function fishInfo(item) {
  if (typeof item === 'string') {
    const f = FISH[item];
    return {
      fishId: f ? f.id : item,
      nama: f ? f.nama : 'Ikan',
      berat: f ? f.beratMin : 1,
      harga: f ? f.hargaDasar : 10,
      warna: f ? f.warna : '#8fd0e0',
      image: f ? f.image : null,
      rarity: f ? f.rarity : 'Common',
      zone: f ? f.zone : null,
    };
  }
  const src = item && typeof item === 'object' ? item : {};
  const f = FISH[src.fishId || src.id] || {};
  const berat = firstNumber(src.berat, src.weight, f.beratMin);
  const harga = firstNumber(src.harga, src.price, f.hargaDasar);
  return {
    fishId: f.id || src.fishId || src.id || 'ikan',
    nama: src.nama || src.name || f.nama || 'Ikan',
    berat: berat == null ? 1 : berat,
    harga: harga == null ? 10 : harga,
    warna: f.warna || '#8fd0e0',
    image: f.image || null,
    rarity: src.rarity || f.rarity || 'Common',
    zone: src.zone || f.zone || null,
  };
}

export function formatBerat(kg) {
  return `${String(Math.round(kg * 100) / 100).replace('.', ',')} kg`;
}

// Fishpedia menyimpan { count, maxBerat } per ikan. Data lama (boolean) tetap aman.
export function pediaEntry(pedia, fishId) {
  const raw = pedia && typeof pedia === 'object' ? pedia[fishId] : null;
  if (!raw) return { count: 0, maxBerat: 0 };
  if (raw === true) return { count: 1, maxBerat: 0 };
  if (typeof raw === 'number') return { count: Number.isFinite(raw) ? raw : 0, maxBerat: 0 };
  if (typeof raw !== 'object') return { count: 0, maxBerat: 0 };
  return {
    count: Number.isFinite(raw.count) ? raw.count : 0,
    maxBerat: Number.isFinite(raw.maxBerat) ? raw.maxBerat : 0,
  };
}

export function countCollected(pedia) {
  return FISH_LIST.filter((f) => pediaEntry(pedia, f.id).count > 0).length;
}
