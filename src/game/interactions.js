// Zona interaksi memakai persen (0-100) pada peta, terpisah dari collision.
// Fungsi murni supaya mudah diuji tanpa browser.

const R = (x1, y1, x2, y2) => ({ x1, y1, x2, y2 });
const inR = (r, x, y) => x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2;

/* ------------------------------------------------------------------ sungai */
export const SUNGAI_TOKO = R(15, 44, 32, 56);
export const SUNGAI_HALTE = R(70, 28, 92, 42);
// Tepi kiri/kanan sungai + dua dermaga kayu.
export const SUNGAI_TEPI = [R(31, 10, 38.5, 90), R(61.5, 10, 69, 90)];
export const SUNGAI_DERMAGA = [R(29, 20, 46, 36), R(22, 71, 48, 96)];

/* ------------------------------------------------------------------ pantai */
export const PANTAI_HALTE = R(14, 36, 35, 46);
export const PANTAI_KAPAL = R(68, 20, 84, 32);
export const PANTAI_DERMAGA = R(44, 20, 84, 30);
// Sisi pantai dari garis pantai melengkung di maps.js.
const COAST = [
  [13, 46.5],
  [26, 43.5],
  [40, 42],
  [53, 42],
  [64, 45],
  [75, 50],
  [86, 56],
  [94, 62],
  [100, 66],
];

export function coastX(y) {
  const first = COAST[0];
  const last = COAST[COAST.length - 1];
  if (y <= first[0]) return first[1];
  if (y >= last[0]) return last[1];
  for (let i = 1; i < COAST.length; i += 1) {
    const [y2, x2] = COAST[i];
    const [y1, x1] = COAST[i - 1];
    if (y <= y2) return x1 + ((x2 - x1) * (y - y1)) / (y2 - y1);
  }
  return last[1];
}

/* -------------------------------------------------------------------- laut */
export const LAUT_PULANG = R(46, 58, 56, 66);
// Pagar dek belakang, dek depan, dan lorong bawah yang menghadap laut.
export const LAUT_PAGAR = [
  R(13, 34, 35, 40.5),
  R(13, 59, 35, 65),
  R(13, 34, 19, 65),
  R(61, 34, 84, 40),
  R(61, 54, 84, 60),
  R(78, 34, 84, 60),
  R(33, 63.5, 68, 67),
];

function sungai(x, y) {
  if (inR(SUNGAI_TOKO, x, y)) return { type: 'shop', label: 'Toko Kucing' };
  if (inR(SUNGAI_HALTE, x, y)) return { type: 'bus', label: 'Naik Bus', to: 'pantai' };
  if (SUNGAI_TEPI.some((r) => inR(r, x, y)) || SUNGAI_DERMAGA.some((r) => inR(r, x, y))) {
    return { type: 'mancing', label: 'Mancing' };
  }
  return null;
}

function pantai(x, y) {
  if (inR(PANTAI_HALTE, x, y)) return { type: 'bus', label: 'Naik Bus (Ke Sungai)', to: 'sungai' };
  if (inR(PANTAI_KAPAL, x, y)) return { type: 'kapal', label: 'Naik Kapal', to: 'laut' };
  if (inR(PANTAI_DERMAGA, x, y)) return { type: 'mancing', label: 'Mancing' };
  // Garis pantai: hanya berlaku di sisi pasir (x >= coast - 9), bukan di air.
  if (y >= 18 && y <= 86 && x <= coastX(y) && x >= coastX(y) - 9) {
    return { type: 'mancing', label: 'Mancing' };
  }
  return null;
}

function laut(x, y) {
  if (inR(LAUT_PULANG, x, y)) return { type: 'pulang', label: 'Pulang ke Pantai', to: 'pantai' };
  if (LAUT_PAGAR.some((r) => inR(r, x, y))) return { type: 'mancing', label: 'Mancing' };
  return null;
}

// Mengembalikan interaksi terdekat/terprioritas di titik itu, atau null.
export function getInteraction(zoneId, x, y) {
  if (zoneId === 'sungai') return sungai(x, y);
  if (zoneId === 'pantai') return pantai(x, y);
  if (zoneId === 'laut') return laut(x, y);
  return null;
}

export function sameInteraction(a, b) {
  if (!a || !b) return a === b;
  return a.type === b.type && a.label === b.label && a.to === b.to;
}
