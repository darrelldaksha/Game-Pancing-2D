// Membuat ikon PWA (PNG) tanpa dependensi tambahan.
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

const crcTable = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i += 1) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePNG(width, height, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    signature,
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Gambar diukuran SS x lalu diperkecil (anti-aliasing sederhana).
function drawIcon(size, pad) {
  const SS = 3;
  const S = size * SS;
  const buf = Buffer.alloc(S * S * 4);
  const inner = S * (1 - pad * 2);
  const off = S * pad;

  const put = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= S || y >= S) return;
    const i = (y * S + x) * 4;
    const alpha = a / 255;
    buf[i] = Math.round(buf[i] * (1 - alpha) + r * alpha);
    buf[i + 1] = Math.round(buf[i + 1] * (1 - alpha) + g * alpha);
    buf[i + 2] = Math.round(buf[i + 2] * (1 - alpha) + b * alpha);
    buf[i + 3] = 255;
  };

  // latar bergradasi
  for (let y = 0; y < S; y += 1) {
    const t = y / S;
    const r = Math.round(10 + t * 8);
    const g = Math.round(44 + t * 26);
    const b = Math.round(64 + t * 26);
    for (let x = 0; x < S; x += 1) put(x, y, r, g, b);
  }

  const cx = off + inner * 0.5;
  const cy = off + inner * 0.5;

  // air: gelombang
  for (let k = 0; k < 3; k += 1) {
    const baseY = off + inner * (0.76 + k * 0.07);
    for (let x = 0; x < inner; x += 1) {
      const wx = off + x;
      const y = baseY + Math.sin((x / inner) * Math.PI * 4 + k) * inner * 0.018;
      for (let d = 0; d < inner * 0.012; d += 1) put(Math.round(wx), Math.round(y + d), 120, 205, 220, 90);
    }
  }

  // badan ikan
  const bodyRx = inner * 0.28;
  const bodyRy = inner * 0.19;
  for (let y = Math.floor(cy - bodyRy); y <= cy + bodyRy; y += 1) {
    for (let x = Math.floor(cx - bodyRx); x <= cx + bodyRx; x += 1) {
      const nx = (x - cx) / bodyRx;
      const ny = (y - cy) / bodyRy;
      if (nx * nx + ny * ny <= 1) put(x, y, 246, 231, 200);
    }
  }

  // ekor
  const tailX = cx - bodyRx * 0.92;
  for (let y = Math.floor(cy - bodyRy * 0.85); y <= cy + bodyRy * 0.85; y += 1) {
    const spread = 1 - Math.abs(y - cy) / (bodyRy * 0.9);
    const tip = tailX - inner * 0.14 * spread;
    for (let x = Math.floor(tip); x <= tailX; x += 1) put(x, y, 246, 231, 200);
  }

  // mata
  const eyeX = cx + bodyRx * 0.5;
  const eyeY = cy - bodyRy * 0.28;
  const eyeR = inner * 0.035;
  for (let y = Math.floor(eyeY - eyeR); y <= eyeY + eyeR; y += 1) {
    for (let x = Math.floor(eyeX - eyeR); x <= eyeX + eyeR; x += 1) {
      if ((x - eyeX) ** 2 + (y - eyeY) ** 2 <= eyeR * eyeR) put(x, y, 11, 36, 48);
    }
  }

  // insang
  for (let y = Math.floor(cy - bodyRy * 0.5); y <= cy + bodyRy * 0.5; y += 1) {
    const nx = (y - cy) / (bodyRy * 1.1);
    const gx = cx - bodyRx * 0.08 - Math.abs(nx) * inner * 0.01;
    for (let d = 0; d < inner * 0.012; d += 1) put(Math.round(gx + d), y, 214, 190, 150);
  }

  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < SS; sy += 1) {
        for (let sx = 0; sx < SS; sx += 1) {
          const i = ((y * SS + sy) * S + (x * SS + sx)) * 4;
          r += buf[i];
          g += buf[i + 1];
          b += buf[i + 2];
        }
      }
      const n = SS * SS;
      const o = (y * size + x) * 4;
      out[o] = Math.round(r / n);
      out[o + 1] = Math.round(g / n);
      out[o + 2] = Math.round(b / n);
      out[o + 3] = 255;
    }
  }
  return encodePNG(size, size, out);
}

const dir = path.join(root, 'public', 'icons');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'icon-192.png'), drawIcon(192, 0.04));
fs.writeFileSync(path.join(dir, 'icon-512.png'), drawIcon(512, 0.04));
fs.writeFileSync(path.join(dir, 'icon-maskable-512.png'), drawIcon(512, 0.14));
console.log('ikon dibuat:', fs.readdirSync(dir).join(', '));
