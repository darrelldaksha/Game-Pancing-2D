// Spritesheet karakter: 3 kolom (Idle, Walk 1, Walk 2) x 4 baris
// (bawah, atas, kanan, kiri). Semua ukuran dalam piksel dunia.
export const SHEET_COLS = 3;
export const SHEET_ROWS = 4;
export const ROW_BY_DIR = { down: 0, up: 1, right: 2, left: 3 };
export const SPRITE_H = 66;
export const SPRITE_FEET_OFFSET = 0; // titik (x, y) pemain = posisi kaki di tanah
export const SPRITE_URL = '/sprites/IMG_20261213_063021.png';

// Inset kecil (piksel sumber) agar garis tepi frame tidak bocor ke frame sebelah.
export const SHEET_INSET = 2;

// Urutan animasi jalan: Walk 1 -> Idle -> Walk 2 -> Idle, ganti tiap 150ms.
export const WALK_FRAME_MS = 150;
const WALK_SEQ = [1, 0, 2, 0];

export function walkFrame(elapsed) {
  const step = Math.max(0, Math.floor(elapsed / (WALK_FRAME_MS / 1000)));
  return WALK_SEQ[step % WALK_SEQ.length];
}

// Hue tetap per ID pemain, supaya warna pemain lain konsisten.
export function hashHue(id) {
  let h = 2166136261;
  const s = String(id || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 360;
}

export function hueFilter(hue) {
  const deg = ((Math.round(Number(hue) || 0) % 360) + 360) % 360;
  return deg === 0 ? 'none' : `hue-rotate(${deg}deg)`;
}

function poolBgColor(r, g, b, cr, cg, cb, tol) {
  const dr = r - cr;
  const dg = g - cg;
  const db = b - cb;
  return dr * dr + dg * dg + db * db <= tol * tol;
}

function makeCanvas(w, h) {
  try {
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  } catch {
    /* jatuh ke canvas biasa */
  }
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return cv;
}

// Siapkan spritesheet untuk dirender:
// - Jika piksel pojok (0,0) sudah transparan (alpha === 0), gambar dipakai apa adanya.
// - Jika latar solid (mis. JPG putih/krem), warna yang mendekati warna pojok (0,0)
//   yang menyambung ke tepi gambar diubah menjadi transparan lewat Offscreen Canvas.
// Hasilnya disimpan di memori dan dipakai game loop.
const BG_TOLERANCE = 48;

export function prepareSheet(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return img;
  const cv = makeCanvas(w, h);
  const c = cv.getContext('2d', { willReadFrequently: true });
  if (!c) return img;
  c.drawImage(img, 0, 0);
  let data;
  try {
    data = c.getImageData(0, 0, w, h);
  } catch {
    return img;
  }
  const d = data.data;

  // 1) Pojok kiri atas sudah transparan -> PNG transparan, pakai apa adanya.
  if (d[3] === 0) return img;

  // 2) Tepi gambar hampir seluruhnya transparan -> anggap PNG transparan
  //    (beberapa piksel tepi bisa punya sisa alpha kecil dari proses simpan).
  let border = 0;
  let clear = 0;
  const countBorder = (x, y) => {
    border += 1;
    if (d[(y * w + x) * 4 + 3] < 16) clear += 1;
  };
  for (let x = 0; x < w; x += 1) {
    countBorder(x, 0);
    countBorder(x, h - 1);
  }
  for (let y = 0; y < h; y += 1) {
    countBorder(0, y);
    countBorder(w - 1, y);
  }
  if (clear / border > 0.6) return img;

  // 3) Latar solid: ambil warna pojok (0,0), flood fill dari semua tepi.
  const cr = d[0];
  const cg = d[1];
  const cb = d[2];
  const seen = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => {
    const i = y * w + x;
    if (seen[i]) return;
    seen[i] = 1;
    const p = i * 4;
    if (poolBgColor(d[p], d[p + 1], d[p + 2], cr, cg, cb, BG_TOLERANCE)) {
      d[p + 3] = 0;
      stack.push(x, y);
    }
  };
  for (let x = 0; x < w; x += 1) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y += 1) {
    push(0, y);
    push(w - 1, y);
  }
  while (stack.length) {
    const y = stack.pop();
    const x = stack.pop();
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }
  c.putImageData(data, 0, 0);
  return cv;
}

export function drawShadow(ctx, wx, wy) {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(wx, wy + SPRITE_FEET_OFFSET + 1, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Panggil dengan ctx.imageSmoothingEnabled = false agar pixel art tetap tajam.
// Hanya SATU frame yang digambar: (col, row) dipotong dari grid 3x4.
export function drawSprite(ctx, sheet, wx, wy, dir, frame, height = SPRITE_H) {
  if (!sheet) return;
  ctx.imageSmoothingEnabled = false;
  const sW = sheet.naturalWidth || sheet.width;
  const sH = sheet.naturalHeight || sheet.height;
  if (!sW || !sH) return;
  const frameW = sW / SHEET_COLS;
  const frameH = sH / SHEET_ROWS;
  const row = ROW_BY_DIR[dir] ?? 0;
  const col = Math.max(0, Math.min(SHEET_COLS - 1, frame | 0));
  const inset = Math.min(SHEET_INSET, frameW / 4, frameH / 4);
  const sx = col * frameW + inset;
  const sy = row * frameH + inset;
  const sw = frameW - inset * 2;
  const sh = frameH - inset * 2;
  const dh = height;
  const dw = (height * sw) / sh; // proporsional mengikuti rasio frame
  const baseY = wy + SPRITE_FEET_OFFSET;
  ctx.drawImage(sheet, sx, sy, sw, sh, wx - dw / 2, baseY - dh, dw, dh);
}
