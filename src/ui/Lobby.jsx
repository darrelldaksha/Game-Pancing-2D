import { useState } from 'react';

export default function Lobby({ initialName, status, error, onCreate, onJoin, onSolo, onRetry }) {
  const [name, setName] = useState(initialName || '');
  const [code, setCode] = useState('');
  const [localError, setLocalError] = useState('');

  const busy = status === 'connecting';
  const cleanName = name.trim();

  const guard = () => {
    if (!cleanName) {
      setLocalError('Isi nama pemain dulu.');
      return false;
    }
    setLocalError('');
    return true;
  };

  const create = () => {
    if (!guard()) return;
    onCreate(cleanName);
  };

  const join = () => {
    if (!guard()) return;
    const roomCode = code.trim().toUpperCase();
    if (roomCode.replace(/[^A-Z0-9]/g, '').length < 4) {
      setLocalError('Masukkan kode room dari Host (contoh: FISH-A1B2).');
      return;
    }
    onJoin(cleanName, roomCode);
  };

  const solo = () => {
    if (!guard()) return;
    onSolo(cleanName);
  };

  return (
    <div className="lobby">
      <div className="lobby-glow" aria-hidden="true" />
      <header className="lobby-head">
        <p className="eyebrow">Nelayan kecil · 3 zona</p>
        <h1>Pancing 2D</h1>
        <p className="sub">Sungai, pantai, dan laut. Main berdua di room yang sama.</p>
      </header>

      <div className="card">
        <label className="field">
          <span>Nama Pemain</span>
          <input
            type="text"
            value={name}
            maxLength={14}
            placeholder="Contoh: Rani"
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <button type="button" className="btn primary" onClick={create} disabled={busy}>
          {busy ? 'Menyambungkan…' : 'Buat Room'}
        </button>

        <div className="divider">
          <span>atau</span>
        </div>

        <label className="field">
          <span>Gabung Room</span>
          <div className="join-row">
            <input
              type="text"
              value={code}
              maxLength={12}
              placeholder="FISH-A1B2"
              autoCapitalize="characters"
              autoComplete="off"
              inputMode="text"
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
            />
            <button type="button" className="btn ghost" onClick={join} disabled={busy}>
              Gabung
            </button>
          </div>
        </label>

        {(localError || error) && <p className="error">{localError || error}</p>}

        {error && !busy && onRetry && (
          <button type="button" className="btn ghost retry-btn" onClick={onRetry}>
            Coba Lagi
          </button>
        )}

        <button type="button" className="link" onClick={solo} disabled={busy}>
          Main sendiri (tanpa room)
        </button>
      </div>

      <p className="foot">Tahap 2 · karakter, tas &amp; transportasi</p>
    </div>
  );
}
