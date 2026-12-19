import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT) || 3002;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

const server = http.createServer((req, res) => {
  if (req.url && req.url.startsWith('/health')) {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
    return;
  }

  let pathname = '/';
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    pathname = '/';
  }
  if (pathname === '/' || pathname === '') pathname = '/index.html';

  const file = path.normalize(path.join(DIST, pathname));
  if (!file.startsWith(DIST)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(file, (err, buf) => {
    if (err) {
      fs.readFile(path.join(DIST, 'index.html'), (err2, html) => {
        if (err2) {
          res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<h1>Build belum ada</h1><p>Jalankan: npm run build</p>');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(html);
      });
      return;
    }
    const ext = path.extname(file).toLowerCase();
    const noStore = pathname === '/index.html' || pathname === '/sw.js' || pathname === '/manifest.json';
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': noStore ? 'no-store' : 'public, max-age=3600',
    });
    res.end(buf);
  });
});

// ---------------------------------------------------------------- rooms -----
const wss = new WebSocketServer({ server, path: '/ws' });
const rooms = new Map(); // code -> Map(id -> player)
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 8;

function makeCode() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    let code = '';
    for (let i = 0; i < 5; i += 1) code += CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0];
    if (!rooms.has(code)) return code;
  }
  return `R${Date.now().toString(36).toUpperCase().slice(-4)}`;
}

function send(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg));
}

function broadcast(code) {
  const room = rooms.get(code);
  if (!room || room.size === 0) return;
  const players = [...room.values()].map((p) => ({
    id: p.id,
    name: p.name,
    x: Math.round(p.x * 100) / 100,
    y: Math.round(p.y * 100) / 100,
    dir: p.dir,
    zone: p.zone,
  }));
  const payload = JSON.stringify({ t: 'state', players });
  for (const p of room.values()) {
    if (p.ws.readyState === 1) p.ws.send(payload);
  }
}

function joinRoom(ws, code, rawName) {
  const name = String(rawName || 'Pemancing').slice(0, 14).trim() || 'Pemancing';
  let room = rooms.get(code);
  if (!room) {
    room = new Map();
    rooms.set(code, room);
  }
  if (room.size >= MAX_PLAYERS) {
    send(ws, { t: 'error', message: 'Room penuh (maksimal 8 pemain).' });
    return;
  }
  const id = Math.random().toString(36).slice(2, 10);
  const player = { id, name, x: 22, y: 62, dir: 'down', zone: 'sungai', ws };
  room.set(id, player);
  ws.roomCode = code;
  ws.playerId = id;
  const players = [...room.values()].map((p) => ({
    id: p.id,
    name: p.name,
    x: p.x,
    y: p.y,
    dir: p.dir,
    zone: p.zone,
  }));
  send(ws, { t: 'joined', code, id, players });
  broadcast(code);
  console.log(`[room ${code}] + ${name} (${room.size})`);
}

function leaveRoom(ws) {
  const code = ws.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  if (room) {
    room.delete(ws.playerId);
    if (room.size === 0) rooms.delete(code);
    else broadcast(code);
  }
  ws.roomCode = null;
  ws.playerId = null;
}

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;

    if (msg.t === 'create') {
      leaveRoom(ws);
      joinRoom(ws, makeCode(), msg.name);
      return;
    }
    if (msg.t === 'join') {
      const code = String(msg.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (code.length < 4) {
        send(ws, { t: 'error', message: 'Kode room minimal 4 huruf.' });
        return;
      }
      if (!rooms.has(code)) {
        send(ws, { t: 'error', message: `Room "${code}" tidak ditemukan.` });
        return;
      }
      leaveRoom(ws);
      joinRoom(ws, code, msg.name);
      return;
    }
    if (msg.t === 'pos') {
      const room = rooms.get(ws.roomCode);
      const player = room && room.get(ws.playerId);
      if (!player) return;
      const x = Number(msg.x);
      const y = Number(msg.y);
      player.x = Number.isFinite(x) ? Math.min(100, Math.max(0, x)) : player.x;
      player.y = Number.isFinite(y) ? Math.min(100, Math.max(0, y)) : player.y;
      if (['up', 'down', 'left', 'right'].includes(msg.dir)) player.dir = msg.dir;
      if (['sungai', 'pantai', 'laut'].includes(msg.zone)) player.zone = msg.zone;
      return;
    }
    if (msg.t === 'catch') {
      const room = rooms.get(ws.roomCode);
      const player = room && room.get(ws.playerId);
      if (!player) return;
      const fish = String(msg.fish || '').trim().slice(0, 40);
      const rarity = String(msg.rarity || '');
      const zone = String(msg.zone || '');
      if (!fish || !['Epic', 'Legendary'].includes(rarity)) return;
      if (!['sungai', 'pantai', 'laut'].includes(zone)) return;
      const payload = JSON.stringify({ t: 'catch', name: player.name, fish, rarity, zone });
      for (const p of room.values()) {
        if (p.ws.readyState === 1) p.ws.send(payload);
      }
      return;
    }
    if (msg.t === 'leave') {
      leaveRoom(ws);
    }
  });

  ws.on('close', () => leaveRoom(ws));
  ws.on('error', () => leaveRoom(ws));
});

// broadcast tick ~10 Hz
setInterval(() => {
  for (const code of rooms.keys()) broadcast(code);
}, 100);

// keepalive
setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 30000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Pancing 2D jalan di http://localhost:${PORT}`);
});
