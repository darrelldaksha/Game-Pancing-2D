import { useEffect, useState } from 'react';
import { AQUARIUM_MAX, formatKoin } from '../game/playerData.js';
import { RARITY, fishInfo, formatBerat, rarityLabel } from '../game/fishData.js';
import { AquariumIcon, CoinIcon, FishIcon, LockIcon } from './icons.jsx';

const ALL_SLOTS = Array.from({ length: AQUARIUM_MAX }, (_, i) => i);

// Modal Akuarium.
// mode "owner"  : "Akuarium Saya" — kelola ikan, taruh/angkat di map.
// mode "view"   : "Koleksi Akuarium [NamaPemain]" — tampilan read-only untuk pemain lain.
export default function Akuarium({
  mode = 'owner',
  profile,
  ownerName = 'Pemain',
  fishList,
  onClose,
  onPutIn,
  onTakeOut,
  onTogglePlace,
}) {
  const isOwner = mode === 'owner';
  const level = isOwner
    ? Math.min(AQUARIUM_MAX, Math.max(0, Math.floor(Number(profile?.levelAkuarium) || 0)))
    : 0;
  const rawFish = isOwner
    ? Array.isArray(profile?.isiAkuarium)
      ? profile.isiAkuarium
      : []
    : Array.isArray(fishList)
      ? fishList
      : [];
  const items = rawFish.map((item) => fishInfo(item));
  const bag = isOwner && Array.isArray(profile?.isiTas) ? profile.isiTas : [];
  const bagFull = bag.length >= (profile?.levelTas || 1);
  const placed = isOwner ? profile?.placedAquarium || null : null;
  const full = items.length >= level;

  const [pick, setPick] = useState(false); // pilih ikan dari Tas
  const [detail, setDetail] = useState(null); // indeks ikan di akuarium
  const [confirmTake, setConfirmTake] = useState(false);

  const detailInfo = detail != null ? items[detail] : null;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (detail != null || pick) {
        e.stopPropagation();
        setConfirmTake(false);
        setDetail(null);
        setPick(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [detail, pick]);

  const closeDetail = () => {
    setConfirmTake(false);
    setDetail(null);
  };

  const doTake = () => {
    if (detail == null) return;
    if (bagFull) return;
    if (onTakeOut) onTakeOut(detail);
    setConfirmTake(false);
    setDetail(null);
  };

  /* ------------------------------------------------------------ mode lihat --- */
  if (!isOwner) {
    return (
      <div
        className="overlay"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <section
          className="modal aquarium"
          role="dialog"
          aria-modal="true"
          aria-label={`Koleksi Akuarium ${ownerName}`}
        >
          <header className="modal-head">
            <div className="modal-title">
              <span className="aq-badge" aria-hidden="true">
                <AquariumIcon size={22} />
              </span>
              <div>
                <h2>Koleksi Akuarium {ownerName}</h2>
                <p className="modal-sub">
                  {items.length > 0
                    ? `${items.length} ikan dipajang di akuarium.`
                    : 'Akuarium ini masih kosong.'}
                </p>
              </div>
            </div>
            <button type="button" className="close-btn" onClick={onClose} aria-label="Tutup koleksi akuarium">
              ×
            </button>
          </header>

          {items.length > 0 ? (
            <div className="aq-view-grid" role="list">
              {items.map((info, i) => (
                <article
                  key={`${i}-${info.fishId}`}
                  role="listitem"
                  className="aq-card"
                  style={{ '--fish': info.warna }}
                  aria-label={`${info.nama}, ${rarityLabel(info.rarity)}, ${formatBerat(info.berat)}`}
                >
                  <div className="aq-card-img">
                    {info.image ? (
                      <img src={info.image} alt={info.nama} draggable="false" loading="lazy" />
                    ) : (
                      <FishIcon size={40} />
                    )}
                  </div>
                  <strong className="aq-card-name">{info.nama}</strong>
                  <span className={`rarity-badge ${info.rarity.toLowerCase()}`}>
                    {rarityLabel(info.rarity)}
                  </span>
                  <span className="aq-card-weight">{formatBerat(info.berat)}</span>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <AquariumIcon size={36} />
              <b>Akuarium kosong</b>
              <span>Pemain ini belum memajang ikan di akuariumnya.</span>
            </div>
          )}

          <div className="confirm-actions">
            <button type="button" className="btn primary" onClick={onClose}>
              Tutup
            </button>
          </div>
        </section>
      </div>
    );
  }

  /* ------------------------------------------------------------ mode pemilik --- */
  return (
    <div
      className="overlay"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="modal aquarium" role="dialog" aria-modal="true" aria-label="Akuarium Saya">
        <header className="modal-head">
          <div className="modal-title">
            <span className="aq-badge" aria-hidden="true">
              <AquariumIcon size={22} />
            </span>
            <div>
              <h2>{pick ? 'Pilih Ikan dari Tas' : 'Akuarium Saya'}</h2>
              <p className="modal-sub">
                Akuarium Lv {level} · {items.length}/{level} slot terisi
                {placed ? ` · Terpasang di ${placed.zone === 'sungai' ? 'Sungai' : placed.zone === 'pantai' ? 'Pantai' : 'Laut'}` : ''}
              </p>
            </div>
          </div>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Tutup akuarium">
            ×
          </button>
        </header>

        {pick ? (
          <>
            <div className="aq-pick-list">
              {bag.length === 0 ? (
                <div className="empty-state">
                  <FishIcon size={34} />
                  <b>Tas kosong</b>
                  <span>Tangkap ikan dulu, lalu pindahkan ke akuarium.</span>
                </div>
              ) : (
                bag.map((item, i) => {
                  const info = fishInfo(item);
                  return (
                    <div
                      key={`${i}-${info.fishId}`}
                      className="aq-pick-row"
                      style={{ '--fish': info.warna }}
                    >
                      <span className="aq-pick-img">
                        {info.image ? (
                          <img src={info.image} alt={info.nama} draggable="false" />
                        ) : (
                          <FishIcon size={26} />
                        )}
                      </span>
                      <span className="aq-pick-info">
                        <strong>{info.nama}</strong>
                        <span className="aq-pick-meta">
                          <span className={`rarity-badge ${info.rarity.toLowerCase()}`}>
                            {rarityLabel(info.rarity)}
                          </span>
                          {formatBerat(info.berat)}
                        </span>
                      </span>
                      <button
                        type="button"
                        className="aq-pick-btn"
                        disabled={full}
                        data-nosfx
                        onClick={() => {
                          if (onPutIn) onPutIn(i);
                        }}
                      >
                        Masukkan
                      </button>
                    </div>
                  );
                })
              )}
            </div>
            <p className={`sheet-note ${full ? 'warn' : ''}`}>
              {full
                ? 'Akuarium penuh. Upgrade akuarium di Toko Kucing untuk menambah slot.'
                : 'Ikan yang masuk ke Akuarium hilang dari Tas dan aman dari Jual Semua.'}
            </p>
            <div className="confirm-actions">
              <button type="button" className="btn ghost" onClick={() => setPick(false)}>
                ‹ Kembali ke Akuarium
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="aquarium-grid">
              {ALL_SLOTS.map((i) => {
                if (i >= level) {
                  return (
                    <div key={i} className="aq-slot locked" aria-label={`Slot ${i + 1} terkunci`}>
                      <LockIcon size={20} />
                      <span>Lv {i + 1}</span>
                    </div>
                  );
                }
                const info = items[i];
                if (info) {
                  return (
                    <button
                      type="button"
                      key={i}
                      className="aq-slot filled"
                      style={{ '--fish': info.warna }}
                      onClick={() => {
                        setConfirmTake(false);
                        setDetail(i);
                      }}
                      aria-label={`Slot ${i + 1}: ${info.nama}, ${rarityLabel(info.rarity)}, ${formatBerat(info.berat)}. Tap untuk detail.`}
                    >
                      {info.image ? (
                        <img src={info.image} alt="" draggable="false" />
                      ) : (
                        <FishIcon size={28} />
                      )}
                      <span className="slot-name">{info.nama}</span>
                      <span className={`rarity-badge slot-rarity ${info.rarity.toLowerCase()}`}>
                        {rarityLabel(info.rarity)}
                      </span>
                      <span className="slot-weight">{formatBerat(info.berat)}</span>
                    </button>
                  );
                }
                return (
                  <div key={i} className="aq-slot empty" aria-label={`Slot ${i + 1} kosong`}>
                    <span>{i + 1}</span>
                  </div>
                );
              })}
            </div>

            {items.length === 0 && (
              <p className="sheet-note">
                Akuarium masih kosong. Tekan tombol di bawah untuk memindahkan ikan dari Tas.
              </p>
            )}

            <button
              type="button"
              className="btn ghost aq-insert-btn"
              onClick={() => setPick(true)}
              disabled={bag.length === 0}
            >
              + Masukkan Ikan dari Tas
            </button>

            <button
              type="button"
              className={`btn ${placed ? 'danger' : 'primary'} aq-place-btn`}
              data-nosfx
              onClick={onTogglePlace}
            >
              {placed ? 'Angkat Akuarium' : 'Taruh Akuarium di Map'}
            </button>
          </>
        )}
      </section>

      {detail != null && detailInfo && (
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
            aria-label={`Detail ${detailInfo.nama}`}
          >
            <div
              className="bag-detail-img"
              style={{
                '--rarity-glow': RARITY[detailInfo.rarity]?.glow || 'rgba(255,255,255,.25)',
                '--fish': detailInfo.warna,
              }}
            >
              {detailInfo.image ? (
                <img src={detailInfo.image} alt={detailInfo.nama} draggable="false" />
              ) : (
                <FishIcon size={64} />
              )}
            </div>
            <h2>{detailInfo.nama}</h2>
            <span className={`rarity-badge bag-detail-rarity ${detailInfo.rarity.toLowerCase()}`}>
              {rarityLabel(detailInfo.rarity)}
            </span>

            <div className="catch-stats">
              <div>
                <span>Berat</span>
                <b>{formatBerat(detailInfo.berat)}</b>
              </div>
              <div>
                <span>Estimasi harga</span>
                <b>
                  <CoinIcon size={14} />
                  {formatKoin(detailInfo.harga)}
                </b>
              </div>
            </div>

            <p className={`sheet-note ${bagFull ? 'warn' : ''}`}>
              {bagFull
                ? 'Tas penuh! Jual ikan dulu di Toko Kucing sebelum mengambil ikan ini.'
                : 'Ambil ikan ini kembali ke Tas untuk dijual atau dilepas.'}
            </p>

            <div className="confirm-actions">
              <button type="button" className="btn ghost" onClick={closeDetail}>
                Tutup
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={() => setConfirmTake(true)}
                disabled={bagFull}
              >
                Ambil ke Tas
              </button>
            </div>
          </section>
        </div>
      )}

      {detail != null && detailInfo && confirmTake && (
        <div
          className="overlay overlay-top bag-confirm-overlay"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setConfirmTake(false);
          }}
        >
          <section className="modal confirm" role="alertdialog" aria-modal="true">
            <h2>Ambil Ikan ke Tas?</h2>
            <p>
              Pindahkan {detailInfo.nama} ({formatBerat(detailInfo.berat)}) dari Akuarium ke Tas?
            </p>
            <div className="confirm-actions">
              <button type="button" className="btn ghost" onClick={() => setConfirmTake(false)}>
                Batal
              </button>
              <button type="button" className="btn primary" onClick={doTake}>
                Ya, Ambil
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
