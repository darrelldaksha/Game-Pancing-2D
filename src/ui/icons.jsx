// Ikon SVG kecil. Semua memakai currentColor supaya mudah diwarnai lewat CSS.
const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

export function CoinIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9.2" fill="#ffd166" stroke="#b9781e" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="5.4" fill="none" stroke="#c58a2a" strokeWidth="1.4" />
      <path d="M12 8.8v6.4M9.9 10.5h4.2M9.9 13.5h4.2" fill="none" stroke="#b9781e" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function CopyIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="8.5" y="8.5" width="11" height="12" rx="2.4" {...stroke} />
      <path d="M15.5 5.2A2.2 2.2 0 0 0 13.3 3H6.7A2.7 2.7 0 0 0 4 5.7v8.6a2.2 2.2 0 0 0 2.2 2.2" {...stroke} />
    </svg>
  );
}

export function CheckIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M5 12.5l4.2 4L19 7" {...stroke} strokeWidth="2.4" />
    </svg>
  );
}

export function BagIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M8.2 9V7.2a3.8 3.8 0 0 1 7.6 0V9" {...stroke} />
      <rect x="4.4" y="8.4" width="15.2" height="11.8" rx="3.4" {...stroke} />
      <path d="M8.6 13.2h6.8" {...stroke} />
    </svg>
  );
}

export function LockIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="5" y="10.5" width="14" height="10" rx="2.6" {...stroke} strokeWidth="2" />
      <path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" {...stroke} strokeWidth="2" />
      <circle cx="12" cy="15.5" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function AquariumIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="3.6" y="4.4" width="16.8" height="13.4" rx="2.4" {...stroke} />
      <path d="M3.8 6.6h16.4" {...stroke} />
      <path d="M5.2 20.2h13.6" {...stroke} strokeWidth="2.2" />
      <path d="M6.8 11.2c1.7-2.1 4-2.1 5.7 0-1.7 2.1-4 2.1-5.7 0Z" fill="currentColor" stroke="none" />
      <path d="M12.5 11.2l1.8-1.7v3.4l-1.8-1.7Z" fill="currentColor" stroke="none" />
      <circle cx="17.2" cy="14.4" r="0.9" fill="currentColor" />
      <circle cx="17.9" cy="10.4" r="0.6" fill="currentColor" />
    </svg>
  );
}

export function BookIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 6.5C10.2 5 7.6 4.6 4.4 5.1v13c3.2-.5 5.8-.1 7.6 1.4 1.8-1.5 4.4-1.9 7.6-1.4v-13C16.4 4.6 13.8 5 12 6.5Z" {...stroke} />
      <path d="M12 6.5v13" {...stroke} />
    </svg>
  );
}

export function SoundIcon({ size = 18, muted = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 9.6h3.4L12 5.6v12.8l-4.6-4H4a1 1 0 0 1-1-1v-2.8a1 1 0 0 1 1-1Z" {...stroke} />
      {muted ? (
        <path d="M15.8 9.4l4.4 5.2M20.2 9.4l-4.4 5.2" {...stroke} strokeWidth="2.1" />
      ) : (
        <>
          <path d="M15.4 9.2a4 4 0 0 1 0 5.6" {...stroke} />
          <path d="M18.1 6.8a7.4 7.4 0 0 1 0 10.4" {...stroke} />
        </>
      )}
    </svg>
  );
}

export function GearIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="3.1" {...stroke} />
      <path
        d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"
        {...stroke}
        strokeWidth="2.2"
      />
    </svg>
  );
}

export function FishIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M2.8 12c2.5-3.7 5.7-5.7 9.2-5.7 3.8 0 6.9 2.2 8.5 5.7-1.6 3.5-4.7 5.7-8.5 5.7-3.5 0-6.7-2-9.2-5.7Z"
        fill="currentColor"
      />
      <path d="M20 12l3.2-3.6v7.2L20 12Z" fill="currentColor" />
      <circle cx="8.2" cy="10.9" r="1.25" fill="#061722" />
    </svg>
  );
}
