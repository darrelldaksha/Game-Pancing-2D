import { useEffect, useState } from 'react';
import { prioritizeFishZone } from '../game/assetQueue.js';
import {
  FISH_LIST,
  RARITY,
  ZONES,
  countCollected,
  formatBerat,
  pediaEntry,
  rarityLabel,
} from '../game/fishData.js';
import { BookIcon } from './icons.jsx';

function PediaImage({ fish, owned }) {
  const [status, setStatus] = useState('loading');

  return (
    <div className="pedia-img">
      <img
        src={fish.image}
        alt={owned ? fish.nama : 'Siluet ikan misterius'}
        className={owned ? '' : 'silhouette'}
        draggable="false"
        onLoad={() => setStatus('ok')}
        onError={() => setStatus('error')}
      />
      {status === 'loading' && (
        <span className="img-loading" role="status" aria-label={`Memuat gambar ${fish.nama}`}>
          <span className="asset-spinner" aria-hidden="true" />
        </span>
      )}
      {status === 'error' && <span className="img-error">Gagal memuat</span>}
    </div>
  );
}

export default function Fishpedia({ profile, onBack, onClose }) {
  const [zone, setZone] = useState('sungai');
  // Ikan zona yang sedang dilihat langsung didahulukan dalam antrean aset.
  useEffect(() => {
    prioritizeFishZone(zone);
  }, [zone]);
  const pedia = profile.fishpedia && typeof profile.fishpedia === 'object' ? profile.fishpedia : {};
  const found = countCollected(pedia);
  const total = FISH_LIST.length;
  const list = FISH_LIST.filter((f) => f.zone === zone);

  const zoneCount = (id) =>
    FISH_LIST.filter((f) => f.zone === id && pediaEntry(pedia, f.id).count > 0).length;
  const zoneTotal = (id) => FISH_LIST.filter((f) => f.zone === id).length;

  return (
    <div
      className="overlay"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="modal fishpedia" role="dialog" aria-modal="true" aria-label="Fishpedia">
        <header className="modal-head">
          <div className="modal-title">
            <span className="pedia-badge" aria-hidden="true">
              <BookIcon size={22} />
            </span>
            <div>
              <h2>Fishpedia</h2>
              <p className="modal-sub">Buku koleksi {total} ikan Nusantara.</p>
            </div>
          </div>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Tutup Fishpedia">
            ×
          </button>
        </header>

        <div className="pedia-progress">
          <div className="pedia-progress-head">
            <strong>
              Terkumpul: {found} / {total}
            </strong>
            <span>{Math.round((found / total) * 100)}%</span>
          </div>
          <div className="pedia-bar" aria-hidden="true">
            <i style={{ width: `${(found / total) * 100}%` }} />
          </div>
        </div>

        <div className="pedia-tabs" role="tablist" aria-label="Filter zona Fishpedia">
          {ZONES.map((z) => (
            <button
              key={z.id}
              type="button"
              role="tab"
              aria-selected={zone === z.id}
              className={zone === z.id ? 'on' : ''}
              onClick={() => setZone(z.id)}
            >
              <span>{z.label}</span>
              <small>
                {zoneCount(z.id)}/{zoneTotal(z.id)}
              </small>
            </button>
          ))}
        </div>

        <div className="pedia-grid" role="list">
          {list.map((f) => {
            const entry = pediaEntry(pedia, f.id);
            const owned = entry.count > 0;
            return (
              <article
                key={f.id}
                role="listitem"
                className={`pedia-card ${owned ? 'owned' : 'unknown'}`}
                style={{ '--rarity-glow': RARITY[f.rarity]?.glow || 'rgba(255,255,255,.2)' }}
                aria-label={owned ? `${f.nama}, ${rarityLabel(f.rarity)}, rekor ${formatBerat(entry.maxBerat)}, ${entry.count} kali` : 'Ikan misterius, belum tertangkap'}
              >
                <PediaImage key={f.id} fish={f} owned={owned} />
                <div className="pedia-card-body">
                  <strong className="pedia-name">{owned ? f.nama : '???'}</strong>
                  {owned ? (
                    <>
                      <span className={`rarity-badge ${f.rarity.toLowerCase()}`}>{rarityLabel(f.rarity)}</span>
                      <div className="pedia-stats">
                        <span>
                          Rekor <b>{formatBerat(entry.maxBerat)}</b>
                        </span>
                        <span>
                          <b>{entry.count}×</b>
                        </span>
                      </div>
                    </>
                  ) : (
                    <span className="pedia-locked">Belum tertangkap</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <p className="sheet-note">Ikan yang belum pernah ditangkap tampil sebagai siluet hitam.</p>

        <div className="confirm-actions">
          <button type="button" className="btn ghost" onClick={onBack}>
            ‹ Kembali ke Tas
          </button>
          <button type="button" className="btn primary" onClick={onClose}>
            Tutup
          </button>
        </div>
      </section>
    </div>
  );
}
