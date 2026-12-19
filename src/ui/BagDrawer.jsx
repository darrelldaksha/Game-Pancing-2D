import { useEffect, useState } from 'react';
import { TAS_MAX, formatKoin } from '../game/playerData.js';
import { RARITY, fishInfo, formatBerat, rarityLabel } from '../game/fishData.js';
import { AquariumIcon, BookIcon, CoinIcon, FishIcon, LockIcon } from './icons.jsx';

export default function BagDrawer({
  profile,
  onClose,
  onOpenFishpedia,
  onOpenAquarium,
  onLockedSlot,
  onDiscard,
}) {
  const hasAquarium = (Number(profile.levelAkuarium) || 0) >= 1;
  const isi = Array.isArray(profile.isiTas) ? profile.isiTas : [];
  const slots = Array.from({ length: TAS_MAX }, (_, i) => i);
  const [detail, setDetail] = useState(null); // indeks slot yang dibuka detailnya
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Detail hanya valid jika slotnya masih berisi.
  const detailItem = detail != null ? isi[detail] : null;
  const info = detailItem ? fishInfo(detailItem) : null;

  useEffect(() => {
    if (detail == null) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (confirmOpen) setConfirmOpen(false);
      else setDetail(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [detail, confirmOpen]);

  const closeDetail = () => {
    setConfirmOpen(false);
    setDetail(null);
  };

  const confirmDiscard = () => {
    if (detail == null) return;
    if (onDiscard) onDiscard(detail);
    setConfirmOpen(false);
    setDetail(null);
  };

  return (
    <div
      className="overlay overlay-sheet"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="sheet" role="dialog" aria-modal="true" aria-label="Tas ikan">
        <div className="sheet-handle" aria-hidden="true" />

        <header className="sheet-head">
          <div>
            <h2>Tas</h2>
            <p className="sheet-sub">
              Tas {isi.length}/{profile.levelTas} · {profile.levelTas} dari {TAS_MAX} slot terbuka
            </p>
          </div>
          <div className="sheet-tools">
            {hasAquarium && (
              <button type="button" className="fishpedia-btn aquarium-btn" onClick={onOpenAquarium}>
                <AquariumIcon size={16} />
                Akuarium
              </button>
            )}
            <button type="button" className="fishpedia-btn" onClick={onOpenFishpedia}>
              <BookIcon size={16} />
              Fishpedia
            </button>
            <button type="button" className="close-btn" onClick={onClose} aria-label="Tutup tas">
              ×
            </button>
          </div>
        </header>

        <div className="bag-grid">
          {slots.map((i) => {
            if (i >= profile.levelTas) {
              return (
                <button
                  type="button"
                  key={i}
                  className="bag-slot locked"
                  onClick={() => onLockedSlot(i)}
                  aria-label={`Slot ${i + 1} terkunci. Buka di level ${i + 1}.`}
                >
                  <LockIcon size={22} />
                  <span>Lv {i + 1}</span>
                </button>
              );
            }

            const item = isi[i];
            if (item) {
              const fi = fishInfo(item);
              return (
                <button
                  type="button"
                  key={i}
                  className="bag-slot filled"
                  style={{ '--fish': fi.warna }}
                  onClick={() => {
                    setConfirmOpen(false);
                    setDetail(i);
                  }}
                  aria-label={`Slot ${i + 1}: ${fi.nama}, ${rarityLabel(fi.rarity)}, ${formatBerat(fi.berat)}. Tap untuk detail.`}
                >
                  {fi.image ? (
                    <img src={fi.image} alt="" draggable="false" />
                  ) : (
                    <FishIcon size={28} />
                  )}
                  <span className="slot-name">{fi.nama}</span>
                  <span className={`rarity-badge slot-rarity ${fi.rarity.toLowerCase()}`}>
                    {rarityLabel(fi.rarity)}
                  </span>
                  <span className="slot-weight">{formatBerat(fi.berat)}</span>
                </button>
              );
            }

            return (
              <div key={i} className="bag-slot empty" aria-label={`Slot ${i + 1} kosong`}>
                <span>{i + 1}</span>
              </div>
            );
          })}
        </div>

        <p className="sheet-note">
          Tap ikan di Tas untuk melihat detail atau melepasnya. Slot bergembok terbuka saat kamu
          upgrade tas di Toko Kucing.
        </p>
      </section>

      {detail != null && info && (
        <div
          className="overlay overlay-top bag-detail-overlay"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) closeDetail();
          }}
        >
          <section
            className="modal confirm bag-detail"
            role="dialog"
            aria-modal="true"
            aria-label={`Detail ${info.nama}`}
          >
            <div
              className="bag-detail-img"
              style={{
                '--rarity-glow': RARITY[info.rarity]?.glow || 'rgba(255,255,255,.25)',
                '--fish': info.warna,
              }}
            >
              {info.image ? (
                <img src={info.image} alt={info.nama} draggable="false" />
              ) : (
                <FishIcon size={64} />
              )}
            </div>
            <h2>{info.nama}</h2>
            <span className={`rarity-badge bag-detail-rarity ${info.rarity.toLowerCase()}`}>
              {rarityLabel(info.rarity)}
            </span>

            <div className="catch-stats">
              <div>
                <span>Berat</span>
                <b>{formatBerat(info.berat)}</b>
              </div>
              <div>
                <span>Estimasi harga</span>
                <b>
                  <CoinIcon size={14} />
                  {formatKoin(info.harga)}
                </b>
              </div>
            </div>

            <div className="confirm-actions">
              <button type="button" className="btn ghost" onClick={closeDetail}>
                Tutup
              </button>
              <button
                type="button"
                className="btn danger"
                onClick={() => setConfirmOpen(true)}
              >
                Buang / Lepas
              </button>
            </div>
          </section>
        </div>
      )}

      {detail != null && info && confirmOpen && (
        <div
          className="overlay overlay-top bag-confirm-overlay"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setConfirmOpen(false);
          }}
        >
          <section
            className="modal confirm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="discard-title"
          >
            <h2 id="discard-title">Lepas Ikan?</h2>
            <p>
              Lepaskan {info.nama} ({formatBerat(info.berat)}) kembali ke air?
            </p>
            <div className="confirm-actions">
              <button type="button" className="btn ghost" onClick={() => setConfirmOpen(false)}>
                Batal
              </button>
              <button
                type="button"
                className="btn danger"
                data-nosfx
                onClick={confirmDiscard}
              >
                Ya, Lepas
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
