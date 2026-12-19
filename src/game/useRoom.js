import { useCallback, useEffect, useRef, useState } from 'react';
import Peer from 'peerjs';

// Multiplayer P2P memakai PeerJS (WebRTC DataConnection).
// Host = Peer dengan ID kode room (contoh: FISH-A1B2). Client terhubung ke Host.
// Topologi bintang: Host meneruskan posisi & notifikasi tangkapan ke semua Client.

const PREFIX = 'FISH-';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ZONES = ['sungai', 'pantai', 'laut'];
const DIRS = ['down', 'up', 'left', 'right'];
const SYNC_MS = 150;

// STUN lengkap agar PeerJS bisa menemukan jalur lintas jaringan
// (Wi-Fi <-> data seluler) di balik NAT.
export const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

const PEER_OPTS = {
  config: {
    iceServers: ICE_SERVERS,
  },
};

const JOIN_TIMEOUT_MS = 10000;
const joinFailMessage = (hostId) =>
  `Room ${hostId} tidak ditemukan / Host sedang offline atau jaringan diblokir firewall.`;

export function randomRoomCode() {
  let out = PREFIX;
  const buf = new Uint32Array(4);
  try {
    crypto.getRandomValues(buf);
  } catch {
    for (let i = 0; i < 4; i += 1) buf[i] = Math.floor(Math.random() * 0xffffffff);
  }
  for (let i = 0; i < 4; i += 1) out += ALPHABET[buf[i] % ALPHABET.length];
  return out;
}

// Terima "FISH-A1B2", "fisha1b2", atau "A1B2" (otomatis jadi FISH-A1B2).
export function normalizeRoomCode(input) {
  const raw = String(input || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (!raw) return '';
  if (raw.length === 4) return `${PREFIX}${raw}`;
  if (raw.startsWith('FISH') && raw.length === 8) return `FISH-${raw.slice(4)}`;
  return `${raw.slice(0, 4)}-${raw.slice(4)}`.replace(/-$/, '');
}

const cleanName = (name) => String(name || '').trim().slice(0, 14) || 'Pemain';
const cleanDir = (dir) => (DIRS.includes(dir) ? dir : 'down');
const cleanZone = (zone) => (ZONES.includes(zone) ? zone : 'sungai');
const cleanRarity = (rarity) => (rarity === 'Epic' || rarity === 'Legendary' ? rarity : null);
const ALL_RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
const eventId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

// Data akuarium yang dikirim antar pemain: posisi + daftar ringkas ikan.
// Hanya berisi data tampilan (id, nama, kelangkaan, berat).
const cleanAquarium = (aq) => {
  if (!aq || typeof aq !== 'object') return null;
  if (!ZONES.includes(aq.zone)) return null;
  const x = Number(aq.x);
  const y = Number(aq.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const fish = [];
  if (Array.isArray(aq.fish)) {
    for (const f of aq.fish.slice(0, 10)) {
      if (!f || typeof f !== 'object') continue;
      const berat = Number(f.berat);
      fish.push({
        id: String(f.id || '').slice(0, 40),
        nama: String(f.nama || 'Ikan').slice(0, 30),
        rarity: ALL_RARITIES.includes(f.rarity) ? f.rarity : 'Common',
        berat: Number.isFinite(berat) ? Math.max(0, Math.round(berat * 100) / 100) : 0,
      });
    }
  }
  return {
    zone: aq.zone,
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    fish,
  };
};

export function useRoom() {
  const [status, setStatus] = useState('lobby'); // lobby | connecting | online | offline
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [selfId, setSelfId] = useState('');
  const [players, setPlayers] = useState([]);
  const [catchEvent, setCatchEvent] = useState(null);

  const peerRef = useRef(null);
  const isHostRef = useRef(false);
  const connsRef = useRef(new Map()); // host: peerId -> DataConnection
  const hostConnRef = useRef(null); // client: koneksi ke host
  const nameRef = useRef('');
  const selfIdRef = useRef('');
  const codeRef = useRef('');
  const playersRef = useRef(new Map());
  const myPosRef = useRef({ x: 22, y: 62, direction: 'down', isMoving: false, zone: 'sungai' });
  const catchRef = useRef(null);
  const syncTimerRef = useRef(null);
  const joinTimerRef = useRef(null);
  const aliveRef = useRef(true);
  const attemptsRef = useRef(0);

  const publishPlayers = useCallback(() => {
    if (!aliveRef.current) return;
    setPlayers(Array.from(playersRef.current.values()));
  }, []);

  const emitCatch = useCallback((payload) => {
    const rarity = cleanRarity(payload.rarity);
    if (!rarity) return;
    const next = {
      id: eventId(),
      name: cleanName(payload.name),
      fish: String(payload.fish || 'Ikan').slice(0, 30),
      rarity,
      zone: cleanZone(payload.zone),
    };
    catchRef.current = next;
    setCatchEvent(next);
  }, []);

  const broadcast = useCallback((msg, exceptId) => {
    for (const [id, conn] of connsRef.current) {
      if (id === exceptId) continue;
      if (!conn || !conn.open) continue;
      try {
        conn.send(msg);
      } catch {
        /* koneksi sedang putus; abaikan */
      }
    }
  }, []);

  const stopSync = useCallback(() => {
    clearInterval(syncTimerRef.current);
    syncTimerRef.current = null;
  }, []);

  const startSync = useCallback(() => {
    stopSync();
    syncTimerRef.current = setInterval(publishPlayers, SYNC_MS);
  }, [stopSync, publishPlayers]);

  const teardown = useCallback(() => {
    clearTimeout(joinTimerRef.current);
    joinTimerRef.current = null;
    stopSync();
    clearInterval(joinTimerRef.current);
    const hostConn = hostConnRef.current;
    hostConnRef.current = null;
    if (hostConn) {
      try {
        if (hostConn.open) hostConn.send({ t: 'bye' });
      } catch {
        /* abaikan */
      }
      try {
        hostConn.close();
      } catch {
        /* abaikan */
      }
    }
    for (const conn of connsRef.current.values()) {
      try {
        if (conn.open) conn.send({ t: 'bye' });
      } catch {
        /* abaikan */
      }
      try {
        conn.close();
      } catch {
        /* abaikan */
      }
    }
    connsRef.current.clear();
    const peer = peerRef.current;
    peerRef.current = null;
    if (peer) {
      try {
        peer.destroy();
      } catch {
        /* abaikan */
      }
    }
    isHostRef.current = false;
    selfIdRef.current = '';
    codeRef.current = '';
    playersRef.current = new Map();
    catchRef.current = null;
  }, [stopSync]);

  const resetState = useCallback(() => {
    setStatus('lobby');
    setCode('');
    setSelfId('');
    setPlayers([]);
    setCatchEvent(null);
    setError('');
  }, []);

  /* ------------------------------------------------------------ host --- */
  const handleHostData = (conn, data) => {
    if (!data || typeof data !== 'object') return;
    const from = conn.peer;
    if (data.t === 'hello') {
      const prev = playersRef.current.get(from);
      const player = {
        id: from,
        name: cleanName(data.name),
        x: prev ? prev.x : 22,
        y: prev ? prev.y : 62,
        direction: prev ? prev.direction : 'down',
        isMoving: false,
        zone: prev ? prev.zone : 'sungai',
        aquarium: prev ? prev.aquarium || null : null,
      };
      playersRef.current.set(from, player);
      startSync();
      try {
        conn.send({ t: 'roster', players: Array.from(playersRef.current.values()) });
      } catch {
        /* abaikan */
      }
      broadcast({ t: 'join', player }, from);
      publishPlayers();
      return;
    }
    if (data.t === 'pos') {
      const prev = playersRef.current.get(from);
      const player = {
        id: from,
        name: prev ? prev.name : cleanName(data.name),
        x: Number(data.x) || 0,
        y: Number(data.y) || 0,
        direction: cleanDir(data.direction),
        isMoving: Boolean(data.isMoving),
        zone: cleanZone(data.zone),
        aquarium: cleanAquarium(data.aquarium),
      };
      playersRef.current.set(from, player);
      broadcast({ t: 'pos', player }, from);
      return;
    }
    if (data.t === 'catch') {
      const rarity = cleanRarity(data.rarity);
      if (!rarity) return;
      const prev = playersRef.current.get(from);
      const msg = {
        t: 'catch',
        name: prev ? prev.name : 'Pemain',
        fish: String(data.fish || 'Ikan').slice(0, 30),
        rarity,
        zone: cleanZone(data.zone),
      };
      broadcast(msg);
      emitCatch(msg);
      return;
    }
    if (data.t === 'bye') {
      connsRef.current.delete(from);
      if (playersRef.current.delete(from)) {
        broadcast({ t: 'leave', id: from }, from);
        publishPlayers();
      }
    }
  };

  const failHost = useCallback(
    (message) => {
      teardown();
      resetState();
      setError(message);
    },
    [teardown, resetState]
  );

  const startHost = useCallback(
    (name) => {
      // Offline: jangan coba buat room; biarkan single-player tetap jalan.
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        teardown();
        resetState();
        return;
      }
      const tryCreate = () => {
        const roomCode = randomRoomCode();
        let peer;
        try {
          peer = new Peer(roomCode, PEER_OPTS);
        } catch {
          failHost('Browser ini tidak mendukung koneksi P2P (WebRTC).');
          return;
        }
        peerRef.current = peer;
        codeRef.current = roomCode;
        setStatus('connecting');
        setError('');

        peer.on('open', (id) => {
          if (peerRef.current !== peer) return;
          isHostRef.current = true;
          selfIdRef.current = id;
          codeRef.current = roomCode;
          const self = {
            id,
            name: nameRef.current,
            ...myPosRef.current,
          };
          playersRef.current = new Map([[id, self]]);
          setCode(roomCode);
          setSelfId(id);
          publishPlayers();
          startSync();
          setStatus('online');
          setError('');
        });

        peer.on('connection', (conn) => {
          if (peerRef.current !== peer) return;
          connsRef.current.set(conn.peer, conn);
          const drop = () => {
            if (connsRef.current.get(conn.peer) === conn) connsRef.current.delete(conn.peer);
            if (playersRef.current.delete(conn.peer)) {
              broadcast({ t: 'leave', id: conn.peer }, conn.peer);
              publishPlayers();
            }
          };
          conn.on('data', (data) => {
            if (peerRef.current !== peer) return;
            handleHostData(conn, data);
          });
          conn.on('close', drop);
          conn.on('error', drop);
        });

        peer.on('error', (err) => {
          if (peerRef.current !== peer) return;
          // Offline / gangguan jaringan: abaikan, jangan ganggu single-player.
          if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
          const type = err && err.type;
          if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'disconnected') return;
          if (type === 'unavailable-id' && attemptsRef.current < 5) {
            attemptsRef.current += 1;
            try {
              peer.destroy();
            } catch {
              /* abaikan */
            }
            tryCreate();
            return;
          }
          if (type === 'peer-unavailable' || type === 'disconnected') return;
          failHost('Gagal membuat room. Periksa koneksi internet lalu coba lagi.');
        });

        peer.on('disconnected', () => {
          // Sinyal putus sementara: data P2P tetap jalan, coba sambung ulang.
          if (peerRef.current === peer && aliveRef.current && !peer.destroyed) {
            try {
              peer.reconnect();
            } catch {
              /* abaikan */
            }
          }
        });
      };
      attemptsRef.current = 0;
      tryCreate();
    },
    [broadcast, emitCatch, failHost, publishPlayers, startSync]
  );

  /* ---------------------------------------------------------- client --- */
  const handleClientData = (data) => {
    if (!data || typeof data !== 'object') return;
    if (data.t === 'roster' && Array.isArray(data.players)) {
      const next = new Map();
      for (const p of data.players) {
        if (p && p.id) next.set(p.id, p);
      }
      playersRef.current = next;
      publishPlayers();
    } else if (data.t === 'join' && data.player && data.player.id) {
      playersRef.current.set(data.player.id, data.player);
    } else if (data.t === 'pos' && data.player && data.player.id) {
      playersRef.current.set(data.player.id, data.player);
    } else if (data.t === 'leave' && data.id) {
      playersRef.current.delete(data.id);
      publishPlayers();
    } else if (data.t === 'catch') {
      emitCatch(data);
    }
  };

  const startClient = useCallback(
    (rawCode, name) => {
      // Offline: jangan coba gabung room; biarkan single-player tetap jalan.
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        teardown();
        resetState();
        return;
      }
      const hostId = normalizeRoomCode(rawCode);
      if (!hostId) {
        resetState();
        setError('Kode room tidak valid.');
        return;
      }
      let peer;
      try {
        peer = new Peer(PEER_OPTS);
      } catch {
        resetState();
        setError('Browser ini tidak mendukung koneksi P2P (WebRTC).');
        return;
      }
      peerRef.current = peer;
      isHostRef.current = false;
      codeRef.current = hostId;
      setStatus('connecting');
      setError('');
      let opened = false;

      const failJoin = (message) => {
        if (peerRef.current !== peer) return;
        clearTimeout(joinTimerRef.current);
        joinTimerRef.current = null;
        teardown();
        resetState();
        setError(message);
      };

      const onHostLost = () => {
        if (peerRef.current !== peer) return;
        if (!opened) return;
        stopSync();
        hostConnRef.current = null;
        playersRef.current = new Map();
        setPlayers([]);
        setStatus('offline');
        setError('Koneksi ke Host terputus. Kamu tetap bisa jalan sendiri.');
      };

      joinTimerRef.current = setTimeout(() => {
        if (peerRef.current === peer && !opened) {
          failJoin(joinFailMessage(hostId));
        }
      }, JOIN_TIMEOUT_MS);

      peer.on('open', (id) => {
        if (peerRef.current !== peer) return;
        selfIdRef.current = id;
        let conn;
        try {
          conn = peer.connect(hostId, { reliable: true, serialization: 'json' });
        } catch {
          failJoin('Gagal terhubung ke room. Coba lagi.');
          return;
        }
        if (!conn) {
          failJoin('Gagal terhubung ke room. Coba lagi.');
          return;
        }
        hostConnRef.current = conn;
        conn.on('open', () => {
          if (peerRef.current !== peer) return;
          opened = true;
          clearTimeout(joinTimerRef.current);
          joinTimerRef.current = null;
          try {
            conn.send({ t: 'hello', name: nameRef.current });
          } catch {
            /* abaikan */
          }
          setCode(hostId);
          setSelfId(id);
          startSync();
          setStatus('online');
          setError('');
        });
        conn.on('data', (data) => {
          if (peerRef.current !== peer) return;
          handleClientData(data);
        });
        conn.on('close', onHostLost);
        conn.on('error', () => {
          if (!opened) failJoin('Gagal terhubung ke room. Coba lagi.');
          else onHostLost();
        });
      });

      peer.on('error', (err) => {
        if (peerRef.current !== peer) return;
        // Offline / gangguan jaringan: abaikan, jangan ganggu single-player.
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        const type = err && err.type;
        if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'disconnected') return;
        if (type === 'peer-unavailable') {
          failJoin(joinFailMessage(hostId));
          return;
        }
        if (!opened) {
          failJoin('Gagal menyambung ke room. Periksa koneksi internet lalu coba lagi.');
        }
      });

      peer.on('disconnected', () => {
        // Sinyal putus sementara (mis. tab tertidur): sambung ulang otomatis.
        if (peerRef.current === peer && aliveRef.current && !peer.destroyed) {
          try {
            peer.reconnect();
          } catch {
            /* abaikan */
          }
        }
      });
    },
    [emitCatch, publishPlayers, resetState, startSync, stopSync, teardown]
  );

  /* --------------------------------------------------------- API publik --- */
  const createRoom = useCallback(
    (name) => {
      teardown();
      nameRef.current = cleanName(name);
      resetState();
      startHost(nameRef.current);
    },
    [resetState, startHost, teardown]
  );

  const joinRoom = useCallback(
    (roomCode, name) => {
      teardown();
      nameRef.current = cleanName(name);
      resetState();
      startClient(roomCode, nameRef.current);
    },
    [resetState, startClient, teardown]
  );

  const leave = useCallback(() => {
    teardown();
    resetState();
  }, [resetState, teardown]);

  const sendPos = useCallback(
    (pos) => {
      if (!pos) return;
      const base = {
        x: Math.round((Number(pos.x) || 0) * 10) / 10,
        y: Math.round((Number(pos.y) || 0) * 10) / 10,
        direction: cleanDir(pos.direction ?? pos.dir),
        isMoving: Boolean(pos.isMoving),
        zone: cleanZone(pos.zone),
        aquarium: cleanAquarium(pos.aquarium),
      };
      myPosRef.current = base;
      const id = selfIdRef.current;
      if (!id) return;
      if (isHostRef.current) {
        const prev = playersRef.current.get(id);
        playersRef.current.set(id, {
          ...(prev || {}),
          id,
          name: nameRef.current,
          ...base,
        });
        broadcast({ t: 'pos', id, name: nameRef.current, ...base });
      } else {
        const conn = hostConnRef.current;
        if (!conn || !conn.open) return;
        try {
          conn.send({ t: 'pos', id, name: nameRef.current, ...base });
        } catch {
          /* abaikan */
        }
      }
    },
    [broadcast]
  );

  const sendCatch = useCallback(
    (payload) => {
      if (!payload) return;
      const rarity = cleanRarity(payload.rarity);
      if (!rarity) return;
      const data = {
        fish: String(payload.fish || 'Ikan').slice(0, 30),
        rarity,
        zone: cleanZone(payload.zone),
      };
      if (isHostRef.current) {
        const msg = { t: 'catch', name: nameRef.current, ...data };
        broadcast(msg);
        emitCatch(msg);
        return;
      }
      const conn = hostConnRef.current;
      if (!conn || !conn.open) return;
      try {
        conn.send({ t: 'catch', ...data });
      } catch {
        /* abaikan */
      }
    },
    [broadcast, emitCatch]
  );

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      teardown();
    };
  }, [teardown]);

  // Saat tab kembali aktif (mis. Host baru kembali dari WhatsApp), sambungkan
  // ulang sinyal PeerJS dengan ID room yang sama bila sempat terputus.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      const peer = peerRef.current;
      if (!peer || peer.destroyed) return;
      if (peer.disconnected) {
        try {
          peer.reconnect();
        } catch {
          /* abaikan; event 'disconnected' akan mencoba lagi */
        }
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  return {
    status,
    error,
    code,
    selfId,
    players,
    catchEvent,
    createRoom,
    joinRoom,
    leave,
    sendPos,
    sendCatch,
  };
}
