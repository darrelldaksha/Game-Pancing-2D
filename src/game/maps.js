// Semua batas memakai persen (0-100) dari ukuran gambar peta.
// Koordinat dunia hanya dipakai untuk kamera dan ukuran karakter.
export const WORLD = { w: 1600, h: 900 };
export const PLAYER_RADIUS = 15; // piksel dunia
export const PLAYER_SPEED = 245; // piksel dunia / detik
export const ZONE_ORDER = ['sungai', 'pantai', 'laut'];

const R = (x1, y1, x2, y2) => ({ x1, y1, x2, y2 });
const inR = (r, x, y) => x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2;
const inAny = (list, x, y) => list.some((r) => inR(r, x, y));

function insidePoly(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/* ------------------------------------------------------------------ sungai */
const SUNGAI_AMAN = R(8, 10, 92, 90);
const SUNGAI_AIR = R(38, 0, 62, 100);
const SUNGAI_JALAN = [
  R(37, 45, 63, 58), // jembatan batu
  R(34, 24, 41, 32), // dermaga atas
  R(38, 75, 45, 82), // dermaga bawah
];
const SUNGAI_PADAT = [
  R(10, 22, 27, 48), // toko kereta kucing
  R(71, 8, 92, 32), // halte + bus abu
];

/* ------------------------------------------------------------------ pantai */
const PANTAI_AMAN = R(10, 18, 100, 86);
// Garis pantai melengkung: air laut ada di sisi kanan poligon ini.
const PANTAI_LAUT = [
  [50, 0],
  [46.5, 13],
  [43.5, 26],
  [42, 40],
  [42, 53],
  [45, 64],
  [50, 75],
  [56, 86],
  [62, 94],
  [66, 100],
  [100, 100],
  [100, 0],
];
// Ujung kiri dermaga dilebarkan ke 41% agar menyambung ke pasir tanpa celah
// (badan pemain harus bisa melangkah dari pasir ke papan dermaga).
const PANTAI_DERMAGA = R(41, 20, 84, 30);
const PANTAI_PADAT = [
  R(14, 15, 34, 38), // halte & bus abu
  R(8, 60, 20, 78), // batu besar kiri bawah
];

/* -------------------------------------------------------------------- laut */
// Sedikit dilebarkan supaya sambungan antar dek tetap bisa dilewati karakter.
const LAUT_DEK = [
  R(13, 34, 35, 65), // dek belakang (kiri)
  R(61, 34, 84, 60), // dek depan (kanan)
  R(33, 57, 68, 67), // lorong bawah penghubung
];
const LAUT_KABIN = R(35, 27, 62, 58);

export const MAPS = {
  sungai: {
    id: 'sungai',
    label: 'Sungai',
    image: '/maps/sungai.png',
    spawn: { x: 22, y: 62 },
    // Titik kedatangan transportasi di peta ini.
    spots: { bus: { x: 80, y: 38 } },
    walkable(x, y) {
      if (!inR(SUNGAI_AMAN, x, y)) return false; // semak & pohon tepi
      if (inAny(SUNGAI_JALAN, x, y)) return true; // jembatan & dermaga
      if (inAny(SUNGAI_PADAT, x, y)) return false; // toko, halte, bus
      if (inR(SUNGAI_AIR, x, y)) return false; // air sungai
      return true;
    },
  },
  pantai: {
    id: 'pantai',
    label: 'Pantai',
    image: '/maps/pantai.png',
    spawn: { x: 30, y: 52 },
    spots: { bus: { x: 28, y: 42 }, boat: { x: 76, y: 27 } },
    walkable(x, y) {
      if (!inR(PANTAI_AMAN, x, y)) return false; // batu, tebing, pohon
      if (inR(PANTAI_DERMAGA, x, y)) return true; // dermaga kayu
      if (inAny(PANTAI_PADAT, x, y)) return false; // halte, bus, batu
      if (insidePoly(PANTAI_LAUT, x, y)) return false; // air laut
      return true;
    },
  },
  laut: {
    id: 'laut',
    label: 'Laut',
    image: '/maps/laut.png',
    spawn: { x: 24, y: 50 },
    spots: { boat: { x: 24, y: 50 } },
    walkable(x, y) {
      if (inR(LAUT_KABIN, x, y)) return false; // kabin kapal
      return inAny(LAUT_DEK, x, y); // hanya dek kapal
    },
  },
};

const RADIUS_X = (PLAYER_RADIUS / WORLD.w) * 100;
const RADIUS_Y = (PLAYER_RADIUS / WORLD.h) * 100;
const SAMPLES = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.71, 0.71],
  [-0.71, 0.71],
  [0.71, -0.71],
  [-0.71, -0.71],
];

// Titik tengah + 8 titik tepi lingkaran karakter harus bisa diinjak.
export function canStand(zoneId, x, y) {
  const map = MAPS[zoneId];
  if (!map) return false;
  for (let i = 0; i < SAMPLES.length; i += 1) {
    const [dx, dy] = SAMPLES[i];
    if (!map.walkable(x + dx * RADIUS_X, y + dy * RADIUS_Y)) return false;
  }
  return true;
}

// Akuarium harus berada di daratan/dek yang bisa diinjak dan berjarak aman
// minimal 5% dari tepi peta serta area air/collision di sekelilingnya.
export const AQUARIUM_MARGIN = 5;
export function canPlaceAquarium(zoneId, x, y) {
  const map = MAPS[zoneId];
  if (!map) return false;
  const m = AQUARIUM_MARGIN;
  if (x < m || x > 100 - m || y < m || y > 100 - m) return false;
  if (!canStand(zoneId, x, y)) return false;
  for (let i = 0; i < SAMPLES.length; i += 1) {
    const [dx, dy] = SAMPLES[i];
    if (!canStand(zoneId, x + dx * m, y + dy * m)) return false;
  }
  return true;
}
