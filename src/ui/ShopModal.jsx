import { useState } from 'react';
import {
  AQUARIUM_COST,
  AQUARIUM_MAX,
  RODS,
  TAS_MAX,
  UPGRADE_COST,
  aquariumCost,
  formatKoin,
  upgradeCost,
} from '../game/playerData.js';
import { fishInfo, formatBerat, rarityLabel } from '../game/fishData.js';
import { CoinIcon, FishIcon } from './icons.jsx';

const LEVELS = Array.from({ length: TAS_MAX }, (_, i) => i + 1); // 1..10

export default function ShopModal({
  profile,
  onClose,
  onSellOne,
  onSellAll,
  onUpgrade,
  onGetRod,
  onBuyAquarium,
}) {
  const [tab, setTab] = useState('jual');
  const isi = Array.isArray(profile.isiTas) ? profile.isiTas : [];
  const total = isi.reduce((sum, item) => sum + fishInfo(item).harga, 0);
  const level = profile.levelTas;
  const cost = upgradeCost(level);
  const maxed = cost == null;
  const canUpgrade = !maxed && profile.coins >= cost;
  const missing = !maxed && profile.coins < cost ? cost - profile.coins : 0;
  const ownedRods = Array.isArray(profile.rods) ? profile.rods : ['bambu'];
  const activeRod = profile.rod || 'bambu';
  const levelAq = Math.min(
    AQUARIUM_MAX,
    Math.max(0, Math.floor(Number(profile.levelAkuarium) || 0))
  );
  const costAq = aquariumCost(levelAq);
  const maxedAq = costAq == null;
  const canBuyAq = !maxedAq && profile.coins >= costAq;
  const missingAq = !maxedAq && profile.coins < costAq ? costAq - profile.coins : 0;

  return (
    <div
      className="overlay"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="modal shop" role="dialog" aria-modal="true" aria-label="Toko Kucing">
        <header className="modal-head">
          <div className="modal-title">
            <span className="cat-badge" aria-hidden="true">
              🐱
            </span>
            <div>
              <h2>Toko Kucing</h2>
              <p className="modal-sub">Jual ikan, upgrade tas, atau ganti pancingan.</p>
            </div>
          </div>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Tutup toko">
            ×
          </button>
        </header>

        <div className="coin-row">
          <span>Koin kamu</span>
          <b>
            <CoinIcon size={16} />
            {formatKoin(profile.coins)}
          </b>
        </div>

        <div className="tabs cols-4" role="tablist" aria-label="Menu Toko Kucing">
          <button
            type="button"
            role="tab"
            id="tab-jual"
            aria-selected={tab === 'jual'}
            aria-controls="panel-jual"
            className={tab === 'jual' ? 'on' : ''}
            onClick={() => setTab('jual')}
          >
            Jual Ikan
          </button>
          <button
            type="button"
            role="tab"
            id="tab-upgrade"
            aria-selected={tab === 'upgrade'}
            aria-controls="panel-upgrade"
            className={tab === 'upgrade' ? 'on' : ''}
            onClick={() => setTab('upgrade')}
          >
            Upgrade Tas
          </button>
          <button
            type="button"
            role="tab"
            id="tab-pancingan"
            aria-selected={tab === 'pancingan'}
            aria-controls="panel-pancingan"
            className={tab === 'pancingan' ? 'on' : ''}
            onClick={() => setTab('pancingan')}
          >
            Pancingan
          </button>
          <button
            type="button"
            role="tab"
            id="tab-akuarium"
            aria-selected={tab === 'akuarium'}
            aria-controls="panel-akuarium"
            className={tab === 'akuarium' ? 'on' : ''}
            onClick={() => setTab('akuarium')}
          >
            Akuarium
          </button>
        </div>

        {tab === 'jual' && (
          <div className="shop-body" id="panel-jual" role="tabpanel" aria-labelledby="tab-jual">
            {isi.length === 0 ? (
              <div className="empty-state">
                <FishIcon size={36} />
                <b>Tas masih kosong</b>
                <span>Tangkap ikan dulu, lalu jual di sini untuk mendapat koin.</span>
              </div>
            ) : (
              <>
                <div className="sell-summary">
                  <span>
                    {isi.length} ikan · total {formatKoin(total)} koin
                  </span>
                  <button type="button" className="sell-all" data-nosfx onClick={onSellAll}>
                    Jual Semua
                  </button>
                </div>
                {isi.map((item, index) => {
                  const info = fishInfo(item);
                  return (
                    <div
                      className="fish-row"
                      key={`${index}-${info.fishId}`}
                      style={{ '--fish': info.warna }}
                    >
                      <span className="fish-icon-wrap">
                        {info.image ? (
                          <img src={info.image} alt="" draggable="false" />
                        ) : (
                          <FishIcon size={28} />
                        )}
                      </span>
                      <span className="fish-info">
                        <strong>{info.nama}</strong>
                        <span className={`rarity-badge shop-rarity ${info.rarity.toLowerCase()}`}>
                          {rarityLabel(info.rarity)}
                        </span>
                        <span className="fish-meta">{formatBerat(info.berat)}</span>
                      </span>
                      <span className="fish-price">
                        <CoinIcon size={13} />
                        {formatKoin(info.harga)}
                      </span>
                      <button type="button" className="sell-one" data-nosfx onClick={() => onSellOne(index)}>
                        Jual
                      </button>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}

        {tab === 'upgrade' && (
          <div className="shop-body" id="panel-upgrade" role="tabpanel" aria-labelledby="tab-upgrade">
            <div className="upgrade-now">
              <span className="upgrade-badge">
                <small>LEVEL</small>
                <strong>{level}</strong>
              </span>
              <div className="upgrade-text">
                <strong>
                  Tas Lv {level} · {level} slot
                </strong>
                <span>
                  {maxed
                    ? 'Tas sudah level maksimal. Kamu bisa membawa 10 ikan.'
                    : `Slot terisi ${isi.length}/${level}. Upgrade menambah 1 slot.`}
                </span>
                <div className="slot-dots" aria-hidden="true">
                  {LEVELS.map((lv) => (
                    <i key={lv} className={lv <= level ? 'on' : ''} />
                  ))}
                </div>
              </div>
            </div>

            <div className="upgrade-action">
              <button type="button" className="upgrade-btn" data-nosfx onClick={onUpgrade} disabled={!canUpgrade}>
                {maxed ? (
                  'Tas Sudah Maksimal (Lv 10)'
                ) : (
                  <>
                    <span>Upgrade ke Lv {level + 1}</span>
                    <CoinIcon size={16} />
                    <span>{formatKoin(cost)}</span>
                  </>
                )}
              </button>
              {!maxed && (
                <p className={`upgrade-hint ${missing > 0 ? 'warn' : ''}`}>
                  {missing > 0
                    ? `Koin belum cukup. Kurang ${formatKoin(missing)} koin.`
                    : 'Bayar sekali, slot langsung terbuka.'}
                </p>
              )}
            </div>

            <div className="price-title">Daftar harga upgrade</div>
            <div className="price-grid">
              {LEVELS.map((lv) => {
                const state = lv === level ? 'current' : lv < level ? 'done' : lv === level + 1 ? 'next' : '';
                return (
                  <div key={lv} className={`price-cell ${state}`}>
                    <span>Lv {lv}</span>
                    <b>{lv === 1 ? 'Gratis' : formatKoin(UPGRADE_COST[lv])}</b>
                  </div>
                );
              })}
            </div>
            <p className="sheet-note">Lv 1 = 1 slot (gratis, bawaan). Lv 10 = 10 slot.</p>
          </div>
        )}

        {tab === 'pancingan' && (
          <div className="shop-body" id="panel-pancingan" role="tabpanel" aria-labelledby="tab-pancingan">
            <div className="rod-list">
              {RODS.map((rod) => {
                const owned = ownedRods.includes(rod.id);
                const equipped = activeRod === rod.id;
                const canBuy = !owned && profile.coins >= rod.harga;
                return (
                  <div
                    key={rod.id}
                    className={`rod-card ${equipped ? 'equipped' : owned ? 'owned' : ''}`}
                    data-rod={rod.id}
                  >
                    <span className={`rod-chip ${rod.id}`} aria-hidden="true" />
                    <div className="rod-info">
                      <strong>{rod.nama}</strong>
                      {rod.harga === 0 ? (
                        <span className="rod-price free">{rod.info}</span>
                      ) : (
                        <span className="rod-price">
                          <CoinIcon size={12} />
                          {rod.info}
                        </span>
                      )}
                      <span className="rod-sweet">Sweet Spot Bar Kekuatan: {rod.sweetSpot}%</span>
                      <span className="rod-meter" aria-hidden="true">
                        <i style={{ width: `${rod.sweetSpot}%` }} />
                      </span>
                    </div>
                    <button
                      type="button"
                      className={`rod-btn ${equipped ? 'equipped' : owned ? 'use' : ''}`}
                      data-nosfx
                      onClick={() => onGetRod(rod.id)}
                      disabled={equipped || (!owned && !canBuy)}
                    >
                      {equipped
                        ? 'Dipakai'
                        : owned
                          ? 'Pakai'
                          : canBuy
                            ? 'Beli & Pakai'
                            : 'Koin Kurang'}
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="sheet-note">
              Zona hijau yang lebih lebar membuat kekuatan lebih mudah dijaga saat menarik ikan.
              Pancingan yang dibeli langsung dipakai.
            </p>
          </div>
        )}

        {tab === 'akuarium' && (
          <div className="shop-body" id="panel-akuarium" role="tabpanel" aria-labelledby="tab-akuarium">
            <div className="upgrade-now">
              <span className="upgrade-badge">
                <small>LEVEL</small>
                <strong>{levelAq}</strong>
              </span>
              <div className="upgrade-text">
                <strong>
                  {levelAq === 0 ? 'Akuarium belum dibeli' : `Akuarium Lv ${levelAq} · ${levelAq} slot`}
                </strong>
                <span>
                  {maxedAq
                    ? 'Akuarium sudah level maksimal. Kamu bisa memajang 10 ikan.'
                    : levelAq === 0
                      ? 'Beli akuarium untuk menyimpan dan memamerkan ikan di map.'
                      : 'Upgrade menambah 1 slot pajangan ikan.'}
                </span>
                <div className="slot-dots" aria-hidden="true">
                  {LEVELS.map((lv) => (
                    <i key={lv} className={lv <= levelAq ? 'on' : ''} />
                  ))}
                </div>
              </div>
            </div>

            <div className="upgrade-action">
              <button
                type="button"
                className="upgrade-btn"
                data-nosfx
                onClick={onBuyAquarium}
                disabled={!canBuyAq}
              >
                {maxedAq ? (
                  'Akuarium Sudah Maksimal (Lv 10)'
                ) : (
                  <>
                    <span>{levelAq === 0 ? 'Klaim Akuarium Lv 1' : `Upgrade ke Lv ${levelAq + 1}`}</span>
                    {costAq === 0 ? (
                      <span>Gratis</span>
                    ) : (
                      <>
                        <CoinIcon size={16} />
                        <span>{formatKoin(costAq)}</span>
                      </>
                    )}
                  </>
                )}
              </button>
              {!maxedAq && (
                <p className={`upgrade-hint ${missingAq > 0 ? 'warn' : ''}`}>
                  {missingAq > 0
                    ? `Koin belum cukup. Kurang ${formatKoin(missingAq)} koin.`
                    : costAq === 0
                      ? 'Gratis! Ambil sekarang, akuarium langsung terbuka.'
                      : 'Bayar sekali, slot akuarium langsung terbuka.'}
                </p>
              )}
            </div>

            <div className="price-title">Daftar harga akuarium</div>
            <div className="price-grid">
              {LEVELS.map((lv) => {
                const state =
                  lv === levelAq ? 'current' : lv < levelAq ? 'done' : lv === levelAq + 1 ? 'next' : '';
                return (
                  <div key={lv} className={`price-cell ${state}`}>
                    <span>
                      Lv {lv} · {lv} slot
                    </span>
                    <b>{AQUARIUM_COST[lv] === 0 ? 'Gratis' : `${formatKoin(AQUARIUM_COST[lv])} Koin`}</b>
                  </div>
                );
              })}
            </div>
            <p className="sheet-note">
              Lv 1 = 1 slot (Gratis). Lv 2 = 95.000 Koin, lalu naik 100.000 per level hingga Lv 10 = 895.000 Koin (10 slot).
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
