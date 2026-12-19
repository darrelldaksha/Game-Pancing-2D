import { formatKoin } from '../game/playerData.js';
import { CoinIcon } from './icons.jsx';

export default function ConfirmDialog({ title, text, cost, cta, coins, onCancel, onConfirm }) {
  const enough = coins >= cost;

  return (
    <div
      className="overlay overlay-top"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <section className="modal confirm" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <h2 id="confirm-title">{title}</h2>
        <p>{text}</p>
        <div className="confirm-cost">
          <span>Biaya berangkat · pulang gratis</span>
          <b>
            <CoinIcon size={16} />
            {formatKoin(cost)} koin
          </b>
        </div>
        <div className="confirm-balance">
          <span>Koin kamu</span>
          <b>{formatKoin(coins)} koin</b>
        </div>
        {!enough && (
          <p className="error">Koin belum cukup. Kurang {formatKoin(cost - coins)} koin.</p>
        )}
        <div className="confirm-actions">
          <button type="button" className="btn ghost" onClick={onCancel}>
            Batal
          </button>
          <button type="button" className="btn primary" onClick={onConfirm} disabled={!enough}>
            {cta}
          </button>
        </div>
      </section>
    </div>
  );
}
