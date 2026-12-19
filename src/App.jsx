import { useCallback, useEffect, useRef, useState } from 'react';
import Lobby from './ui/Lobby.jsx';
import GameView from './game/GameView.jsx';
import { useRoom } from './game/useRoom.js';
import { loadProfile, resetProfile, saveProfile } from './game/playerData.js';
import * as sfx from './game/sfx.js';

export default function App() {
  const [profile, setProfile] = useState(loadProfile);
  const [inGame, setInGame] = useState(false);
  const [solo, setSolo] = useState(false);
  const room = useRoom();
  const lastAttemptRef = useRef(null);

  useEffect(() => {
    if (room.status === 'online') setInGame(true);
  }, [room.status]);

  // Audio: aktifkan pada sentuhan pertama + bunyi klik lembut untuk semua tombol UI.
  useEffect(() => {
    const offUnlock = sfx.installUnlock();
    const onClickSound = (e) => {
      if (e.button != null && e.button !== 0) return;
      const el = e.target instanceof Element ? e.target.closest('button, [role="button"], a') : null;
      if (!el || el.disabled) return;
      if (el.hasAttribute('data-nosfx')) return;
      sfx.click();
    };
    window.addEventListener('pointerdown', onClickSound, true);
    return () => {
      offUnlock();
      window.removeEventListener('pointerdown', onClickSound, true);
    };
  }, []);

  const remember = useCallback(
    (name) => {
      const next = { ...profile, name };
      setProfile(next);
      saveProfile(next);
      return next;
    },
    [profile]
  );

  // Semua perubahan data pemain (koin, tas, transportasi) lewat sini supaya tersimpan.
  const updateProfile = useCallback((updater) => {
    setProfile((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
      saveProfile(next);
      return next;
    });
  }, []);

  // Restart progress: bersihkan localStorage game, lalu pakai profil awal yang bersih.
  const resetAll = useCallback(() => {
    const fresh = resetProfile(profile.name);
    setProfile(fresh);
    saveProfile(fresh);
  }, [profile.name]);

  // Import save data: pakai profil hasil restore lalu simpan ke localStorage.
  const importAll = useCallback((next) => {
    setProfile(next);
    saveProfile(next);
  }, []);

  const handleCreate = useCallback(
    (name) => {
      remember(name);
      lastAttemptRef.current = { kind: 'create', name };
      setSolo(false);
      room.createRoom(name);
    },
    [remember, room]
  );

  const handleJoin = useCallback(
    (name, roomCode) => {
      remember(name);
      lastAttemptRef.current = { kind: 'join', name, code: roomCode };
      setSolo(false);
      room.joinRoom(roomCode, name);
    },
    [remember, room]
  );

  const handleRetry = useCallback(() => {
    const last = lastAttemptRef.current;
    if (!last) return;
    if (last.kind === 'create') handleCreate(last.name);
    else handleJoin(last.name, last.code);
  }, [handleCreate, handleJoin]);

  const handleSolo = useCallback(
    (name) => {
      remember(name);
      setSolo(true);
      setInGame(true);
    },
    [remember]
  );

  const exit = useCallback(() => {
    if (!solo) room.leave();
    setInGame(false);
  }, [room, solo]);

  if (!inGame) {
    return (
      <Lobby
        initialName={profile.name}
        status={room.status}
        error={room.error}
        onCreate={handleCreate}
        onJoin={handleJoin}
        onSolo={handleSolo}
        onRetry={handleRetry}
      />
    );
  }

  return (
    <GameView
      profile={profile}
      onUpdateProfile={updateProfile}
      solo={solo}
      roomCode={solo ? 'SOLO' : room.code}
      selfId={room.selfId}
      players={solo ? [] : room.players}
      connection={solo ? 'solo' : room.status}
      sendPos={solo ? null : room.sendPos}
      sendCatch={solo ? null : room.sendCatch}
      catchEvent={solo ? null : room.catchEvent}
      onExit={exit}
      onResetProfile={resetAll}
      onImportProfile={importAll}
    />
  );
}
