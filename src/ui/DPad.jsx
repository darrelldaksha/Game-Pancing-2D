export default function DPad({ onHold }) {
  const bind = (dir) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* abaikan */
      }
      e.currentTarget.classList.add('on');
      onHold(dir, true);
    },
    onPointerUp: (e) => {
      e.preventDefault();
      e.currentTarget.classList.remove('on');
      onHold(dir, false);
    },
    onPointerCancel: (e) => {
      e.currentTarget.classList.remove('on');
      onHold(dir, false);
    },
    onContextMenu: (e) => e.preventDefault(),
  });

  return (
    <div className="dpad" role="group" aria-label="Tombol arah">
      <button type="button" className="dpad-up" aria-label="Atas" {...bind('up')}>
        ▲
      </button>
      <button type="button" className="dpad-left" aria-label="Kiri" {...bind('left')}>
        ◀
      </button>
      <button type="button" className="dpad-down" aria-label="Bawah" {...bind('down')}>
        ▼
      </button>
      <button type="button" className="dpad-right" aria-label="Kanan" {...bind('right')}>
        ▶
      </button>
    </div>
  );
}
