import { useCallback, useEffect, useRef, useState } from 'react';
import DPad from '../ui/DPad.jsx';
import BagDrawer from '../ui/BagDrawer.jsx';
import ShopModal from '../ui/ShopModal.jsx';
import Fishpedia from '../ui/Fishpedia.jsx';
import FishingView from '../ui/FishingView.jsx';
import ConfirmDialog from '../ui/ConfirmDialog.jsx';
import Akuarium from '../ui/Akuarium.jsx';
import SettingsModal from '../ui/SettingsModal.jsx';
import { BagIcon, CheckIcon, CoinIcon, CopyIcon, GearIcon, SoundIcon } from '../ui/icons.jsx';
import { MAPS, WORLD, PLAYER_SPEED, canStand, canPlaceAquarium } from './maps.js';
import { BUS_COST, KAPAL_COST, aquariumCost, formatKoin, getRod, upgradeCost } from './playerData.js';
import { fishInfo, rarityLabel } from './fishData.js';
import * as sfx from './sfx.js';
import { getInteraction, sameInteraction } from './interactions.js';
import { SPRITE_H, SPRITE_FEET_OFFSET, hashHue, hueFilter, drawShadow, drawSprite, walkFrame } from './sprites.js';
import {
  startAssetQueue,
  subscribeAssets,
  getAssetImage,
  getSheet,
  prioritizeZone,
} from './assetQueue.js';

const ZOOM = 1.85;
const FONT = 'ui-rounded, system-ui, -apple-system, sans-serif';

// Lengkungan Jembatan Batu di zona Sungai (persen dari ukuran peta,
// sama dengan area jembatan di maps.js). Hanya untuk tampilan.
const BRIDGE = { x1: 37, y1: 45, x2: 63, y2: 58 };
const MAX_ARCH_H = WORLD.h * 0.025; // 2,5% tinggi peta = 22,5 px dunia

function bridgeArchWorldY(ent) {
  if (ent.x < BRIDGE.x1 || ent.x > BRIDGE.x2 || ent.y < BRIDGE.y1 || ent.y > BRIDGE.y2) return 0;
  const t = Math.min(1, Math.max(0, (ent.x - BRIDGE.x1) / (BRIDGE.x2 - BRIDGE.x1)));
  return Math.sin(t * Math.PI) * MAX_ARCH_H;
}

// Gambar akuarium pixel-art langsung di canvas (koordinat dunia).
function drawAquarium(ctx, wx, wy, fish, now, ownerName) {
  const x = Math.round(wx);
  const W = 58;
  const tankH = 44;
  const baseY = Math.round(wy) + 8;
  const tankTop = baseY - 9 - tankH;
  const left = x - Math.round(W / 2);
  const waterTop = tankTop + 7;
  const waterBottom = baseY - 7;

  ctx.save();
  // bayangan
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x, baseY + 2, 33, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // kaca + air
  ctx.fillStyle = 'rgba(150, 225, 245, 0.3)';
  ctx.fillRect(left, tankTop, W, tankH);
  ctx.fillStyle = 'rgba(30, 130, 180, 0.8)';
  ctx.fillRect(left + 2, waterTop, W - 4, waterBottom - waterTop);
  ctx.fillStyle = 'rgba(20, 95, 140, 0.55)';
  ctx.fillRect(left + 2, waterBottom - 10, W - 4, 10);
  ctx.fillStyle = 'rgba(150, 235, 255, 0.85)';
  ctx.fillRect(left + 2, waterTop, W - 4, 1.5);

  // kilau kaca
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(left + 5, tankTop + 3, 4, tankH - 8);
  ctx.fillRect(left + 11, tankTop + 3, 1.5, tankH - 14);

  // siluet ikan kecil berenang pelan di dalamnya
  ctx.imageSmoothingEnabled = false;
  const n = Math.min(10, fish.length);
  for (let i = 0; i < n; i += 1) {
    const fi = fishInfo(fish[i]);
    const lane = n > 1 ? i % 4 : 0;
    const laneH = (waterBottom - 12 - (waterTop + 6)) / 3;
    const fy = waterTop + 8 + lane * laneH;
    const range = (W - 28) / 2;
    const phase = (now / 1000) * (0.55 + (i % 3) * 0.14) + i * 1.7;
    const fx = x + Math.sin(phase) * range;
    const dir = Math.cos(phase) >= 0 ? 1 : -1;
    ctx.fillStyle = fi.warna || '#ffd166';
    ctx.fillRect(Math.round(fx - 4), Math.round(fy - 1.5), 8, 3);
    ctx.fillRect(Math.round(fx - dir * 6.5 - (dir > 0 ? 0 : 1.5)), Math.round(fy - 2.5), 2.5, 5);
    ctx.fillRect(Math.round(fx - 1), Math.round(fy - 3.5), 3, 2);
  }

  // gelembung kecil naik
  for (let i = 0; i < 5; i += 1) {
    const speed = 9 + (i % 3) * 3;
    const span = waterBottom - 9 - (waterTop + 2);
    const prog = ((now / 1000) * speed + i * 17) % span;
    const by = waterBottom - 9 - prog;
    const bx = left + 10 + ((i * 13) % (W - 20)) + Math.sin(now / 500 + i) * 1.5;
    ctx.strokeStyle = 'rgba(220, 250, 255, 0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(bx, by, 1.5 + (i % 2), 0, Math.PI * 2);
    ctx.stroke();
  }

  // rangka kayu bawah
  ctx.fillStyle = '#2e1c0e';
  ctx.fillRect(left - 4, baseY - 7, W + 8, 9);
  ctx.fillStyle = '#5a3a1e';
  ctx.fillRect(left - 4, baseY - 7, W + 8, 4);
  ctx.fillStyle = '#7a5027';
  ctx.fillRect(left - 4, baseY - 7, W + 8, 1.5);

  // rangka atas & tiang samping gelap
  ctx.fillStyle = '#2e1c0e';
  ctx.fillRect(left - 4, tankTop - 6, W + 8, 7);
  ctx.fillStyle = '#5a3a1e';
  ctx.fillRect(left - 4, tankTop - 6, W + 8, 3);
  ctx.fillStyle = '#7a5027';
  ctx.fillRect(left - 4, tankTop - 6, W + 8, 1.2);
  ctx.fillStyle = '#2e1c0e';
  ctx.fillRect(left - 2, tankTop - 2, 3, tankH + 1);
  ctx.fillRect(left + W - 1, tankTop - 2, 3, tankH + 1);
  ctx.strokeStyle = 'rgba(180, 240, 255, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(left + 0.5, tankTop + 0.5, W - 1, tankH - 1);

  // label nama di atas akuarium
  const label = `Akuarium ${ownerName}`;
  ctx.font = `700 10px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(4, 18, 26, 0.92)';
  ctx.strokeText(label, x, tankTop - 15);
  ctx.fillStyle = '#b9f5e2';
  ctx.fillText(label, x, tankTop - 15);
  ctx.restore();
}

export default function GameView({
  profile,
  onUpdateProfile,
  solo,
  roomCode,
  selfId,
  players,
  connection,
  sendPos,
  sendCatch,
  catchEvent,
  onExit,
  onResetProfile,
  onImportProfile,
}) {
  const canvasRef = useRef(null);

  const [zoneId, setZoneId] = useState('sungai');
  const zoneRef = useRef('sungai');
  const posRef = useRef({ ...MAPS.sungai.spawn });
  const facingRef = useRef('down');
  const keysRef = useRef({ up: false, down: false, left: false, right: false });
  const camRef = useRef({ x: 0, y: 0, init: false });
  const viewRef = useRef({ w: 1, h: 1, dpr: 1 });
  const peersRef = useRef(new Map());
  const walkRef = useRef(0);
  const frameRef = useRef(0);
  const movingRef = useRef(false);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const [, setAssetTick] = useState(0);
  const [interaction, setInteraction] = useState(null);
  const [panel, setPanel] = useState(null); // null | 'tas' | 'fishpedia' | 'toko' | 'akuarium'
  const [aqFrom, setAqFrom] = useState('map'); // asal modal Akuarium: 'bag' | 'map'
  const [viewAquarium, setViewAquarium] = useState(null); // koleksi akuarium pemain lain
  const [confirm, setConfirm] = useState(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [muted, setMuted] = useState(() => sfx.isMuted());
  const [toast, setToast] = useState(null);
  const [banner, setBanner] = useState(null);
  const [copied, setCopied] = useState(false);

  const panelRef = useRef(null);
  const confirmRef = useRef(null);
  const resetRef = useRef(false);
  const settingsRef = useRef(false);
  const aqFromRef = useRef('map');
  aqFromRef.current = aqFrom;
  const viewAqRef = useRef(null);
  viewAqRef.current = viewAquarium;
  const tapRef = useRef({ originX: 0, originY: 0, scale: 1 });
  const toastTimer = useRef(null);
  const copyTimer = useRef(null);

  const clearKeys = useCallback(() => {
    const k = keysRef.current;
    k.up = false;
    k.down = false;
    k.left = false;
    k.right = false;
  }, []);

  /* --------------------------------------------------------------- toast --- */
  const toastMsg = useCallback((text) => {
    setToast({ id: Date.now(), text });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(
    () => () => {
      clearTimeout(toastTimer.current);
      clearTimeout(copyTimer.current);
    },
    []
  );

  /* ------------------------------------------- banner tangkapan langka --- */
  useEffect(() => {
    if (!catchEvent) return undefined;
    setBanner(catchEvent);
    const id = setTimeout(() => setBanner(null), 4500);
    return () => clearTimeout(id);
  }, [catchEvent]);

  /* ------------------------------------------------ overlay mengunci gerak --- */
  useEffect(() => {
    panelRef.current = panel;
    if (panel) clearKeys();
  }, [panel, clearKeys]);

  useEffect(() => {
    confirmRef.current = confirm;
    if (confirm) clearKeys();
  }, [confirm, clearKeys]);

  useEffect(() => {
    resetRef.current = resetOpen;
    if (resetOpen) clearKeys();
  }, [resetOpen, clearKeys]);

  useEffect(() => {
    settingsRef.current = settingsOpen;
    if (settingsOpen) clearKeys();
  }, [settingsOpen, clearKeys]);

  useEffect(() => {
    if (viewAquarium) clearKeys();
  }, [viewAquarium, clearKeys]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (resetRef.current) {
        setResetOpen(false);
      } else if (settingsRef.current) {
        setSettingsOpen(false);
      } else if (viewAqRef.current) {
        setViewAquarium(null);
      } else if (confirmRef.current) {
        setConfirm(null);
      } else if (panelRef.current === 'fishpedia') {
        setPanel('tas');
      } else if (panelRef.current === 'akuarium') {
        setPanel(aqFromRef.current === 'bag' ? 'tas' : null);
      } else if (panelRef.current) {
        setPanel(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* ----------------------------------------------------- interaksi terdekat --- */
  useEffect(() => {
    const tick = () => {
      const cur = getInteraction(zoneRef.current, posRef.current.x, posRef.current.y);
      setInteraction((prev) => (sameInteraction(prev, cur) ? prev : cur));
    };
    const id = setInterval(tick, 90);
    return () => clearInterval(id);
  }, []);

  /* ---------------------------------------------------------- data pemain --- */
  useEffect(() => {
    const peers = peersRef.current;
    const seen = new Set();
    for (const p of players || []) {
      if (p.id === selfId) continue;
      seen.add(p.id);
      const cur = peers.get(p.id);
      if (cur) {
        if (cur.zone !== p.zone) {
          cur.x = p.x;
          cur.y = p.y;
          cur.zone = p.zone;
        }
        cur.tx = p.x;
        cur.ty = p.y;
        cur.dir = p.direction ?? p.dir ?? cur.dir;
        cur.moving = Boolean(p.isMoving);
        cur.name = p.name;
        cur.aquarium = p.aquarium || null;
      } else {
        peers.set(p.id, {
          id: p.id,
          name: p.name,
          zone: p.zone,
          dir: p.direction ?? p.dir ?? 'down',
          x: p.x,
          y: p.y,
          tx: p.x,
          ty: p.y,
          moving: Boolean(p.isMoving),
          aquarium: p.aquarium || null,
          hue: hashHue(p.id),
          walk: 0,
          frame: 0,
        });
      }
    }
    for (const id of [...peers.keys()]) {
      if (!seen.has(id)) peers.delete(id);
    }
  }, [players, selfId]);

  /* ------------------------------------------------------- kirim posisi 150ms --- */
  useEffect(() => {
    if (!sendPos) return undefined;
    const id = setInterval(() => {
      const p = profileRef.current;
      const placed = p.placedAquarium;
      const aquarium =
        (Number(p.levelAkuarium) || 0) >= 1 && placed
          ? {
              zone: placed.zone,
              x: placed.x,
              y: placed.y,
              fish: (Array.isArray(p.isiAkuarium) ? p.isiAkuarium : []).map((item) => {
                const fi = fishInfo(item);
                return { id: fi.fishId, nama: fi.nama, rarity: fi.rarity, berat: fi.berat };
              }),
            }
          : null;
      sendPos({
        x: Math.round(posRef.current.x * 10) / 10,
        y: Math.round(posRef.current.y * 10) / 10,
        direction: facingRef.current,
        isMoving: movingRef.current,
        zone: zoneRef.current,
        aquarium,
      });
    }, 150);
    return () => clearInterval(id);
  }, [sendPos]);

  /* -------------------------------------------------------------- ukuran layar --- */
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return undefined;
    const resize = () => {
      const rect = cv.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(1, Math.round(rect.width * dpr));
      cv.height = Math.max(1, Math.round(rect.height * dpr));
      viewRef.current = { w: rect.width, h: rect.height, dpr };
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    window.addEventListener('orientationchange', resize);
    return () => {
      ro.disconnect();
      window.removeEventListener('orientationchange', resize);
    };
  }, []);

  /* ------------------------------------------------------ antrean aset bertahap --- */
  // Tahap 1 hanya memuat peta Sungai + spritesheet karakter. Aset lain masuk
  // antrean latar belakang setelah Sungai tampil dan bisa dimainkan.
  useEffect(() => {
    startAssetQueue();
    return subscribeAssets(() => setAssetTick((n) => (n + 1) % 1000000));
  }, []);

  /* ---------------------------------------------------------------- keyboard --- */
  useEffect(() => {
    const set = (e, down) => {
      if (panelRef.current || confirmRef.current || resetRef.current || viewAqRef.current) return;
      const k = keysRef.current;
      const key = (e.key || '').toLowerCase();
      if (key === 'arrowup' || key === 'w') k.up = down;
      else if (key === 'arrowdown' || key === 's') k.down = down;
      else if (key === 'arrowleft' || key === 'a') k.left = down;
      else if (key === 'arrowright' || key === 'd') k.right = down;
      else return;
      e.preventDefault();
    };
    const onDown = (e) => set(e, true);
    const onUp = (e) => set(e, false);
    const onBlur = () => clearKeys();
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [clearKeys]);

  /* -------------------------------------------------------------- pindah zona --- */
  const travelTo = useCallback(
    (id, at) => {
      const map = MAPS[id];
      if (!map) return;
      const spot = at || map.spawn;
      prioritizeZone(id);
      zoneRef.current = id;
      setZoneId(id);
      posRef.current = { x: spot.x, y: spot.y };
      camRef.current.init = false;
      facingRef.current = 'down';
      walkRef.current = 0;
      frameRef.current = 0;
      setInteraction(getInteraction(id, spot.x, spot.y));
      movingRef.current = false;
      frameRef.current = 0;
      if (sendPos) sendPos({ x: spot.x, y: spot.y, direction: 'down', isMoving: false, zone: id });
    },
    [sendPos]
  );

  /* ---------------------------------------------------------- transportasi --- */
  // Bayar per pergi: Sungai -> Pantai = 150, Pantai -> Laut = 1.500.
  // Pulang selalu gratis: Pantai -> Sungai dan Laut -> Pantai = 0.
  const rideBus = (to) => {
    const from = zoneRef.current;
    const target = to || (from === 'sungai' ? 'pantai' : 'sungai');
    prioritizeZone(target);
    if (target === 'pantai') {
      if (profile.coins < BUS_COST) {
        toastMsg(`Koin belum cukup! Naik Bus butuh ${formatKoin(BUS_COST)} Koin.`);
        return;
      }
      setConfirm({
        kind: 'bus',
        nextZone: 'pantai',
        cost: BUS_COST,
        title: 'Naik Bus ke Pantai?',
        text: 'Bayar tiket sekali berangkat. Perjalanan pulang Pantai ke Sungai gratis.',
        cta: `Bayar ${formatKoin(BUS_COST)} Koin`,
      });
      return;
    }
    travelTo('sungai', MAPS.sungai.spots.bus);
    sfx.bus();
    toastMsg('Naik Bus ke Sungai. Pulang gratis!');
  };

  const rideKapal = () => {
    if (zoneRef.current !== 'pantai') return;
    prioritizeZone('laut');
    if (profile.coins < KAPAL_COST) {
      toastMsg(`Koin belum cukup! Naik Kapal butuh ${formatKoin(KAPAL_COST)} Koin.`);
      return;
    }
    setConfirm({
      kind: 'kapal',
      nextZone: 'laut',
      cost: KAPAL_COST,
      title: 'Naik Kapal ke Laut?',
      text: 'Bayar tiket sekali berangkat. Perjalanan pulang Laut ke Pantai gratis.',
      cta: `Bayar ${formatKoin(KAPAL_COST)} Koin`,
    });
  };

  const payTravel = () => {
    const c = confirmRef.current;
    if (!c) return;
    if (profile.coins < c.cost) {
      toastMsg(`Koin belum cukup! Butuh ${formatKoin(c.cost)} Koin.`);
      setConfirm(null);
      return;
    }
    confirmRef.current = null;
    setConfirm(null);
    onUpdateProfile((p) => {
      if (p.coins < c.cost) return p;
      return { ...p, coins: Math.max(0, p.coins - c.cost) };
    });
    const spot = MAPS[c.nextZone].spots[c.kind === 'bus' ? 'bus' : 'boat'];
    travelTo(c.nextZone, spot);
    if (c.kind === 'bus') sfx.bus();
    else sfx.ship();
    toastMsg(
      c.kind === 'bus'
        ? `Naik Bus ke Pantai: -${formatKoin(c.cost)} Koin.`
        : `Naik Kapal ke Laut: -${formatKoin(c.cost)} Koin.`
    );
  };

  const goHome = () => {
    travelTo('pantai', MAPS.pantai.spots.boat);
    sfx.ship();
    toastMsg('Kamu kembali ke Pantai. Pulang gratis!');
  };

  const handleInteract = () => {
    if (!interaction) return;
    if (interaction.type === 'shop') setPanel('toko');
    else if (interaction.type === 'bus') rideBus(interaction.to);
    else if (interaction.type === 'kapal') rideKapal();
    else if (interaction.type === 'pulang') goHome();
    else if (interaction.type === 'mancing') {
      if (profile.isiTas.length >= profile.levelTas) {
        toastMsg('Tas penuh! Jual ikanmu di Toko Kucing di Sungai.');
        return;
      }
      setPanel('mancing');
    }
  };

  /* ------------------------------------------------------------------ toko --- */
  const sellOne = (index) => {
    const item = profile.isiTas[index];
    if (!item) return;
    const info = fishInfo(item);
    onUpdateProfile((p) => {
      if (index >= p.isiTas.length) return p;
      const isi = [...p.isiTas];
      isi.splice(index, 1);
      return { ...p, coins: p.coins + info.harga, isiTas: isi };
    });
    toastMsg(`${info.nama} terjual: +${formatKoin(info.harga)} koin.`);
    sfx.coin();
  };

  const sellAll = () => {
    if (!profile.isiTas.length) return;
    const total = profile.isiTas.reduce((sum, item) => sum + fishInfo(item).harga, 0);
    onUpdateProfile((p) => ({ ...p, coins: p.coins + total, isiTas: [] }));
    toastMsg(`Semua ikan terjual: +${formatKoin(total)} koin.`);
    sfx.coin();
  };

  // Buang / lepas ikan dari Tas. Fishpedia TIDAK diubah.
  const discardFish = (index) => {
    const item = profile.isiTas[index];
    if (!item) return;
    const info = fishInfo(item);
    onUpdateProfile((p) => {
      const isi = Array.isArray(p.isiTas) ? [...p.isiTas] : [];
      if (index >= isi.length) return p;
      isi.splice(index, 1);
      return { ...p, isiTas: isi };
    });
    sfx.discard();
    toastMsg(`${info.nama} dilepaskan kembali ke air.`);
  };

  const upgradeBag = () => {
    const cost = upgradeCost(profile.levelTas);
    if (cost == null) return;
    if (profile.coins < cost) {
      toastMsg('Koin belum cukup untuk upgrade tas.');
      return;
    }
    onUpdateProfile((p) => {
      const c = upgradeCost(p.levelTas);
      if (c == null || p.coins < c) return p;
      return { ...p, coins: p.coins - c, levelTas: p.levelTas + 1 };
    });
    toastMsg(`Tas naik ke Lv ${profile.levelTas + 1}. Slot baru terbuka!`);
    sfx.upgrade();
  };

  // Beli pancingan (jika belum punya) lalu langsung pakai. Pancingan milik sendiri bisa diganti bebas.
  const getRodAction = (rodId) => {
    const rod = getRod(rodId);
    const owned = Array.isArray(profile.rods) ? profile.rods : ['bambu'];
    if (owned.includes(rod.id)) {
      if (profile.rod === rod.id) return;
      onUpdateProfile((p) => ({ ...p, rod: rod.id }));
      toastMsg(`${rod.nama} dipakai.`);
      sfx.click();
      return;
    }
    if (profile.coins < rod.harga) {
      toastMsg(`Koin belum cukup! Butuh ${formatKoin(rod.harga)} Koin.`);
      return;
    }
    onUpdateProfile((p) => {
      const ownedNow = Array.isArray(p.rods) ? p.rods : ['bambu'];
      if (ownedNow.includes(rod.id)) return { ...p, rod: rod.id };
      if (p.coins < rod.harga) return p;
      return { ...p, coins: p.coins - rod.harga, rods: [...ownedNow, rod.id], rod: rod.id };
    });
    toastMsg(`${rod.nama} dibeli dan dipakai! -${formatKoin(rod.harga)} Koin.`);
    sfx.upgrade();
  };

  const onLockedSlot = (i) => {
    toastMsg(`Slot ${i + 1} terkunci. Upgrade tas ke Lv ${i + 1} di Toko Kucing.`);
  };

  /* -------------------------------------------------------------- akuarium --- */
  const buyAquarium = () => {
    const p0 = profileRef.current;
    const cur = Math.floor(Number(p0.levelAkuarium) || 0);
    const cost = aquariumCost(cur);
    if (cost == null) return;
    if (p0.coins < cost) {
      toastMsg(`Koin belum cukup! Butuh ${formatKoin(cost)} Koin.`);
      return;
    }
    onUpdateProfile((p) => {
      const lv = Math.floor(Number(p.levelAkuarium) || 0);
      const c = aquariumCost(lv);
      if (c == null || p.coins < c) return p;
      return { ...p, coins: p.coins - c, levelAkuarium: lv + 1 };
    });
    toastMsg(
      cur === 0
        ? 'Akuarium Lv 1 diklaim gratis! Buka lewat Tas untuk mengisi ikan.'
        : `Akuarium naik ke Lv ${cur + 1}. Slot baru terbuka!`
    );
    sfx.upgrade();
  };

  const putInAquarium = (index) => {
    const p0 = profileRef.current;
    const isi = Array.isArray(p0.isiTas) ? p0.isiTas : [];
    const aq = Array.isArray(p0.isiAkuarium) ? p0.isiAkuarium : [];
    const lv = Math.floor(Number(p0.levelAkuarium) || 0);
    if (index < 0 || index >= isi.length) return;
    if (lv < 1 || aq.length >= lv) {
      toastMsg('Akuarium penuh! Upgrade akuarium di Toko Kucing.');
      return;
    }
    const info = fishInfo(isi[index]);
    onUpdateProfile((p) => {
      const list = Array.isArray(p.isiTas) ? p.isiTas : [];
      const cur = Array.isArray(p.isiAkuarium) ? p.isiAkuarium : [];
      const level = Math.floor(Number(p.levelAkuarium) || 0);
      if (index >= list.length || level < 1 || cur.length >= level) return p;
      const nextBag = [...list];
      const [moved] = nextBag.splice(index, 1);
      return { ...p, isiTas: nextBag, isiAkuarium: [...cur, moved] };
    });
    sfx.click();
    toastMsg(`${info.nama} dipindahkan ke Akuarium.`);
  };

  const takeOutAquarium = (index) => {
    const p0 = profileRef.current;
    const aq = Array.isArray(p0.isiAkuarium) ? p0.isiAkuarium : [];
    const isi = Array.isArray(p0.isiTas) ? p0.isiTas : [];
    if (index < 0 || index >= aq.length) return;
    if (isi.length >= (p0.levelTas || 1)) {
      toastMsg('Tas penuh! Jual ikan dulu sebelum mengambil ikan dari Akuarium.');
      return;
    }
    const info = fishInfo(aq[index]);
    onUpdateProfile((p) => {
      const cur = Array.isArray(p.isiAkuarium) ? p.isiAkuarium : [];
      const list = Array.isArray(p.isiTas) ? p.isiTas : [];
      if (index >= cur.length || list.length >= (p.levelTas || 1)) return p;
      const nextAq = [...cur];
      const [moved] = nextAq.splice(index, 1);
      return { ...p, isiAkuarium: nextAq, isiTas: [...list, moved] };
    });
    sfx.click();
    toastMsg(`${info.nama} diambil ke Tas.`);
  };

  const togglePlaceAquarium = () => {
    const p0 = profileRef.current;
    if ((Number(p0.levelAkuarium) || 0) < 1) return;
    if (p0.placedAquarium) {
      onUpdateProfile((p) => ({ ...p, placedAquarium: null }));
      sfx.click();
      toastMsg('Akuarium diangkat dari map.');
      return;
    }
    const zone = zoneRef.current;
    const pos = posRef.current;
    if (!canPlaceAquarium(zone, pos.x, pos.y)) {
      sfx.fail();
      toastMsg('Tidak bisa menaruh akuarium di pinggir!');
      return;
    }
    // Taruh di dekat pemain: pilih titik valid pertama di sekitar posisi berdiri.
    const offsets = [
      [0, 3.4],
      [4.2, 0],
      [-4.2, 0],
      [0, -3.4],
      [3.6, 2.6],
      [-3.6, 2.6],
      [3.6, -2.6],
      [-3.6, -2.6],
      [0, 0],
    ];
    let spot = { x: Math.round(pos.x * 10) / 10, y: Math.round(pos.y * 10) / 10 };
    for (const [dx, dy] of offsets) {
      const x = Math.round((pos.x + dx) * 10) / 10;
      const y = Math.round((pos.y + dy) * 10) / 10;
      if (canPlaceAquarium(zone, x, y)) {
        spot = { x, y };
        break;
      }
    }
    onUpdateProfile((p) => ({ ...p, placedAquarium: { zone, x: spot.x, y: spot.y } }));
    sfx.upgrade();
    toastMsg('Akuarium ditaruh di map! Tap akuarium untuk membukanya.');
    setPanel(null);
  };

  const closeAquarium = () => setPanel(aqFrom === 'bag' ? 'tas' : null);

  // Tap langsung pada akuarium di canvas: milik sendiri -> kelola, pemain lain -> lihat koleksi.
  const handleCanvasTap = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (panelRef.current || confirmRef.current || resetRef.current || viewAqRef.current) return;
    const cv = canvasRef.current;
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const { originX, originY, scale } = tapRef.current;
    if (!scale) return;
    const wx = originX + sx / scale;
    const wy = originY + sy / scale;
    const p = profileRef.current;
    const list = [];
    if ((Number(p.levelAkuarium) || 0) >= 1 && p.placedAquarium) {
      list.push({
        own: true,
        zone: p.placedAquarium.zone,
        x: p.placedAquarium.x,
        y: p.placedAquarium.y,
        fish: Array.isArray(p.isiAkuarium) ? p.isiAkuarium : [],
      });
    }
    for (const peer of peersRef.current.values()) {
      if (!peer.aquarium) continue;
      list.push({
        own: false,
        zone: peer.aquarium.zone,
        x: peer.aquarium.x,
        y: peer.aquarium.y,
        fish: peer.aquarium.fish || [],
        ownerName: peer.name || 'Pemain',
      });
    }
    let hit = null;
    let best = Infinity;
    for (const a of list) {
      if (a.zone !== zoneRef.current) continue;
      const ax = (a.x / 100) * WORLD.w;
      const ay = (a.y / 100) * WORLD.h;
      if (wx >= ax - 34 && wx <= ax + 34 && wy >= ay - 78 && wy <= ay + 16) {
        const d = Math.hypot(wx - ax, wy - (ay - 30));
        if (d < best) {
          best = d;
          hit = a;
        }
      }
    }
    if (!hit) return;
    sfx.click();
    if (hit.own) {
      setAqFrom('map');
      setPanel('akuarium');
    } else {
      setViewAquarium({ ownerName: hit.ownerName, fish: hit.fish, zone: hit.zone });
    }
  };

  const toggleSound = () => {
    const next = !muted;
    sfx.setMuted(next);
    setMuted(next);
    if (!next) sfx.click();
  };

  /* ------------------------------------------------------ restart progress --- */
  const cancelReset = () => setResetOpen(false);

  const closeAllPanels = () => {
    setSettingsOpen(false);
    setResetOpen(false);
    setPanel(null);
    setConfirm(null);
    setBanner(null);
    setViewAquarium(null);
    setAqFrom('map');
    clearKeys();
  };

  // Buka konfirmasi restart dari menu Pengaturan.
  const openResetFromSettings = () => {
    setSettingsOpen(false);
    setResetOpen(true);
  };

  // Import save data: terapkan profil hasil restore lalu kembali ke Sungai.
  const handleImportProfile = (data) => {
    if (!data || !onImportProfile) return;
    onImportProfile(data);
    closeAllPanels();
    travelTo('sungai', { x: 50, y: 55 });
    toastMsg('Progres berhasil dipulihkan!');
  };

  const confirmReset = () => {
    if (onResetProfile) onResetProfile();
    setResetOpen(false);
    setPanel(null);
    setConfirm(null);
    setBanner(null);
    setViewAquarium(null);
    setAqFrom('map');
    clearKeys();
    travelTo('sungai', { x: 50, y: 55 });
    toastMsg('Progres berhasil di-reset!');
  };

  /* ------------------------------------------------------------- salin kode --- */
  const copyCode = async () => {
    const text = roomCode;
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch {
        ok = false;
      }
    }
    setCopied(ok);
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 1500);
    toastMsg(ok ? `Kode room ${text} disalin.` : `Kode room: ${text}`);
  };

  /* ---------------------------------------------------------------- game loop --- */
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return undefined;
    const ctx = cv.getContext('2d');
    if (!ctx) return undefined;
    let raf = 0;
    let last = performance.now();

    const frame = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      const map = MAPS[zoneRef.current];
      const pos = posRef.current;
      const locked = Boolean(
        panelRef.current ||
          confirmRef.current ||
          resetRef.current ||
          settingsRef.current ||
          viewAqRef.current
      );
      if (locked) clearKeys();

      // --- input & gerak dengan sliding collision
      const keys = keysRef.current;
      const dx = locked ? 0 : (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const dy = locked ? 0 : (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      const moving = dx !== 0 || dy !== 0;
      movingRef.current = moving;
      if (moving) {
        const len = Math.hypot(dx, dy) || 1;
        const nx = dx / len;
        const ny = dy / len;
        const stepX = ((nx * PLAYER_SPEED) / WORLD.w) * 100 * dt;
        const stepY = ((ny * PLAYER_SPEED) / WORLD.h) * 100 * dt;
        if (stepX !== 0 && canStand(zoneRef.current, pos.x + stepX, pos.y)) pos.x += stepX;
        if (stepY !== 0 && canStand(zoneRef.current, pos.x, pos.y + stepY)) pos.y += stepY;
        facingRef.current =
          Math.abs(nx) > Math.abs(ny) ? (nx > 0 ? 'right' : 'left') : ny > 0 ? 'down' : 'up';
      }

      // --- animasi langkah: Walk 1 -> Idle -> Walk 2 -> Idle tiap 150ms.
      // Saat diam, kunci ke kolom 0 (Idle) sesuai arah hadap terakhir.
      if (moving) {
        walkRef.current += dt;
        frameRef.current = walkFrame(walkRef.current);
      } else {
        walkRef.current = 0;
        frameRef.current = 0;
      }

      // --- kamera follow + clamp
      const { w: vw, h: vh, dpr } = viewRef.current;
      const scale = Math.max((vh / WORLD.h) * ZOOM, vw / WORLD.w);
      const visW = vw / scale;
      const visH = vh / scale;
      const px = (pos.x / 100) * WORLD.w;
      const py = (pos.y / 100) * WORLD.h;

      const cam = camRef.current;
      if (!cam.init) {
        cam.x = px;
        cam.y = py;
        cam.init = true;
      }
      const smooth = 1 - Math.exp(-dt * 9);
      const clampX = (v) =>
        visW >= WORLD.w ? WORLD.w / 2 : Math.min(WORLD.w - visW / 2, Math.max(visW / 2, v));
      const clampY = (v) =>
        visH >= WORLD.h ? WORLD.h / 2 : Math.min(WORLD.h - visH / 2, Math.max(visH / 2, v));
      cam.x = clampX(cam.x + (px - cam.x) * smooth);
      cam.y = clampY(cam.y + (py - cam.y) * smooth);

      const originX = cam.x - visW / 2;
      const originY = cam.y - visH / 2;
      tapRef.current = { originX, originY, scale };

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);
      // Latar lembut hijau-biru sungai selama peta belum selesai dimuat.
      const bgImg = getAssetImage(`map:${map.id}`);
      if (bgImg) {
        ctx.fillStyle = '#071722';
        ctx.fillRect(0, 0, vw, vh);
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, vh);
        grad.addColorStop(0, '#123f4a');
        grad.addColorStop(0.55, '#155247');
        grad.addColorStop(1, '#0f3a33');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, vw, vh);
      }

      // --- dunia
      ctx.save();
      ctx.translate(-originX * scale, -originY * scale);
      ctx.scale(scale, scale);

      // Peta Top-Down, sprite karakter, dan akuarium memakai nearest-neighbor agar pixel art tajam.
      ctx.imageSmoothingEnabled = false;
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, WORLD.w, WORLD.h);
      } else {
        ctx.fillStyle = '#175046';
        ctx.fillRect(0, 0, WORLD.w, WORLD.h);
      }
      ctx.imageSmoothingEnabled = false;

      // --- kumpulkan pemain (pemain lain di zona yang sama + diri sendiri)
      const entities = [];
      for (const peer of peersRef.current.values()) {
        if (peer.zone !== map.id) continue;
        const f = 1 - Math.exp(-dt * 12);
        peer.x += (peer.tx - peer.x) * f;
        peer.y += (peer.ty - peer.y) * f;
        const far = Math.hypot(peer.tx - peer.x, peer.ty - peer.y) > 0.35;
        if (far || peer.moving) {
          peer.walk += dt;
          peer.frame = walkFrame(peer.walk);
        } else {
          peer.walk = 0;
          peer.frame = 0;
        }
        entities.push({
          id: peer.id,
          name: peer.name || 'Pemain',
          x: peer.x,
          y: peer.y,
          dir: peer.dir,
          frame: peer.frame,
          hue: peer.hue,
          self: false,
        });
      }
      entities.push({
        id: 'self',
        name: `${profile.name || 'Kamu'} (kamu)`,
        x: pos.x,
        y: pos.y,
        dir: facingRef.current,
        frame: frameRef.current,
        hue: 0,
        self: true,
      });
            entities.sort((a, b) => a.y - b.y);

      for (const ent of entities) {
        const wx = (ent.x / 100) * WORLD.w;
        const wy = (ent.y / 100) * WORLD.h;
        ent.wx = wx;
        ent.wy = wy;
        ent.arch = map.id === 'sungai' ? bridgeArchWorldY(ent) : 0;
      }

      // --- akuarium di zona ini (milik sendiri + pemain lain di Room)
      const ownP = profileRef.current;
      const aqList = [];
      if (
        (Number(ownP.levelAkuarium) || 0) >= 1 &&
        ownP.placedAquarium &&
        ownP.placedAquarium.zone === map.id
      ) {
        aqList.push({
          x: ownP.placedAquarium.x,
          y: ownP.placedAquarium.y,
          fish: Array.isArray(ownP.isiAkuarium) ? ownP.isiAkuarium : [],
          ownerName: ownP.name || 'Kamu',
        });
      }
      for (const peer of peersRef.current.values()) {
        const aq = peer.aquarium;
        if (!aq || peer.zone !== map.id || aq.zone !== map.id) continue;
        aqList.push({
          x: aq.x,
          y: aq.y,
          fish: aq.fish || [],
          ownerName: peer.name || 'Pemain',
        });
      }

      // Gambar pemain & akuarium berurutan dari atas ke bawah (y-sort).
      const drawList = [
        ...entities.map((ent) => ({ kind: 'player', y: ent.y, ent })),
        ...aqList.map((aq) => ({ kind: 'aq', y: aq.y, aq })),
      ].sort((a, b) => a.y - b.y);

      const sheet = getSheet();
      for (const item of drawList) {
        if (item.kind === 'aq') {
          const a = item.aq;
          drawAquarium(ctx, (a.x / 100) * WORLD.w, (a.y / 100) * WORLD.h, a.fish, now, a.ownerName);
          continue;
        }
        const ent = item.ent;
        if (!sheet) continue;
        const drawY = ent.wy - ent.arch;
        drawShadow(ctx, ent.wx, drawY);
        // Pemain lain diwarnai beda lewat hue-rotate sesuai ID, lalu filter direset.
        ctx.filter = ent.self ? 'none' : hueFilter(ent.hue);
        drawSprite(ctx, sheet, ent.wx, drawY, ent.dir, ent.frame);
        ctx.filter = 'none';
      }
      ctx.restore();

      // --- label nama (layar, tidak ikut skala kamera)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `700 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';

      for (const ent of entities) {
        const sx = (ent.wx - originX) * scale;
        const sy = (ent.wy - ent.arch + SPRITE_FEET_OFFSET - SPRITE_H - originY) * scale - 11;
        if (sx < -90 || sx > vw + 90 || sy < -20 || sy > vh + 20) continue;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(4, 18, 26, 0.92)';
        ctx.strokeText(ent.name, sx, sy);
        ctx.fillStyle = ent.self ? '#b9f5e2' : '#fff3d6';
        ctx.fillText(ent.name, sx, sy);
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [profile.name, clearKeys]);

  const onHold = useCallback((dir, down) => {
    keysRef.current[dir] = down;
  }, []);

  const bagCount = profile.isiTas.length;
  const showRoom = !solo && Boolean(roomCode);
  const waitingRoom = !solo && !roomCode;
  const actionActive = Boolean(interaction);
  const mapReady = Boolean(getAssetImage(`map:${zoneId}`));

  return (
    <div className="game">
      <canvas ref={canvasRef} className="stage" onPointerDown={handleCanvasTap} />
      {!mapReady && (
        <div className="stage-loading" role="status" aria-live="polite">
          <span className="asset-spinner" aria-hidden="true" />
          <span>Memuat {MAPS[zoneId].label}...</span>
        </div>
      )}

      <header className="hud">
        <div className="hud-left">
          <button type="button" className="icon-btn" onClick={onExit} aria-label="Keluar ke lobi">
            ‹
          </button>
          <span className="hud-pill zone">{MAPS[zoneId].label}</span>
        </div>
        <div className="hud-right">
          <span className="hud-pill coins" aria-label={`Koin: ${formatKoin(profile.coins)}`}>
            <CoinIcon size={15} />
            <span>{formatKoin(profile.coins)}</span>
          </span>
          {showRoom ? (
            <span className="hud-pill room">
              <span className="room-tag">ROOM</span>
              <b>{roomCode}</b>
              <button
                type="button"
                className={`copy-btn ${copied ? 'copied' : ''}`}
                onClick={copyCode}
                aria-label="Salin kode room"
              >
                {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
              </button>
            </span>
          ) : (
            <span className="hud-pill room solo">
              {waitingRoom ? 'MENYAMBUNG…' : 'SOLO'}
            </span>
          )}
          <button
            type="button"
            className="sound-btn"
            data-nosfx
            onClick={toggleSound}
            aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
            aria-pressed={muted}
            title={muted ? 'Suara mati' : 'Suara nyala'}
          >
            <SoundIcon size={17} muted={muted} />
          </button>
          <button
            type="button"
            className="sound-btn gear-btn"
            onClick={() => setSettingsOpen(true)}
            aria-label="Pengaturan: Backup & Pindah Data"
            title="Pengaturan"
          >
            <GearIcon size={17} />
          </button>
        </div>
      </header>

      <DPad onHold={onHold} />

      <button
        type="button"
        className="bag-btn"
        onClick={() => setPanel('tas')}
        aria-label={`Buka tas: ${bagCount} dari ${profile.levelTas} slot terisi`}
      >
        <BagIcon size={16} />
        <span>Tas</span>
        <b>
          {bagCount}/{profile.levelTas}
        </b>
      </button>

      <button
        type="button"
        className={`action-btn ${actionActive ? 'active' : ''}`}
        onClick={handleInteract}
        disabled={!actionActive}
        aria-label={
          actionActive ? `Aksi: ${interaction.label}` : 'Tidak ada objek interaksi di dekatmu'
        }
      >
        <span className="action-label">{actionActive ? interaction.label : 'Interaksi'}</span>
      </button>

      {panel === 'tas' && (
        <BagDrawer
          profile={profile}
          onClose={() => setPanel(null)}
          onOpenFishpedia={() => setPanel('fishpedia')}
          onOpenAquarium={() => {
            setAqFrom('bag');
            setPanel('akuarium');
          }}
          onLockedSlot={onLockedSlot}
          onDiscard={discardFish}
        />
      )}

      {panel === 'fishpedia' && (
        <Fishpedia profile={profile} onBack={() => setPanel('tas')} onClose={() => setPanel(null)} />
      )}

      {panel === 'akuarium' && (
        <Akuarium
          mode="owner"
          profile={profile}
          onClose={closeAquarium}
          onPutIn={putInAquarium}
          onTakeOut={takeOutAquarium}
          onTogglePlace={togglePlaceAquarium}
        />
      )}

      {viewAquarium && (
        <Akuarium
          mode="view"
          profile={profile}
          ownerName={viewAquarium.ownerName}
          fishList={viewAquarium.fish}
          onClose={() => setViewAquarium(null)}
        />
      )}

      {panel === 'toko' && (
        <ShopModal
          profile={profile}
          onClose={() => setPanel(null)}
          onSellOne={sellOne}
          onSellAll={sellAll}
          onUpgrade={upgradeBag}
          onGetRod={getRodAction}
          onBuyAquarium={buyAquarium}
        />
      )}

      {panel === 'mancing' && (
        <FishingView
          zoneId={zoneId}
          profile={profile}
          onUpdateProfile={onUpdateProfile}
          onClose={() => setPanel(null)}
          onToast={toastMsg}
          sendCatch={sendCatch}
        />
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.title}
          text={confirm.text}
          cost={confirm.cost}
          cta={confirm.cta}
          coins={profile.coins}
          onCancel={() => setConfirm(null)}
          onConfirm={payTravel}
        />
      )}

      {banner && (
        <div
          key={banner.id}
          className={`catch-banner rarity-${String(banner.rarity || '').toLowerCase()}`}
          role="status"
          aria-live="polite"
        >
          <span className="catch-banner-dot" aria-hidden="true" />
          <span>
            <b>{banner.name}</b> menangkap <b>{banner.fish}</b> [{rarityLabel(banner.rarity)}] di{' '}
            {MAPS[banner.zone]?.label || banner.zone}!
          </span>
        </div>
      )}

      {settingsOpen && (
        <SettingsModal
          profile={profile}
          onClose={() => setSettingsOpen(false)}
          onOpenReset={openResetFromSettings}
          onImport={handleImportProfile}
          onToast={toastMsg}
        />
      )}

      {resetOpen && (
        <div
          className="overlay overlay-top"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) cancelReset();
          }}
        >
          <section
            className="modal confirm reset-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="reset-title"
            aria-describedby="reset-desc"
          >
            <h2 id="reset-title">Mulai Ulang Permainan?</h2>
            <p id="reset-desc">
              Yakin ingin menghapus semua progres dan mulai dari awal? Semua koin, level tas,
              pancingan yang dimiliki, akuarium beserta isinya, dan koleksi Fishpedia akan
              dihapus permanen dan tidak bisa dikembalikan.
            </p>
            <div className="confirm-actions">
              <button type="button" className="btn ghost" onClick={cancelReset}>
                Batal
              </button>
              <button type="button" className="btn danger" onClick={confirmReset}>
                Ya, Mulai Ulang
              </button>
            </div>
          </section>
        </div>
      )}

      {toast && (
        <div key={toast.id} className="toast" role="status" aria-live="polite">
          {toast.text}
        </div>
      )}
    </div>
  );
}
