/**
 * ZK Auto badge: a yellow plate with a car in side profile riding on the same
 * dashed lane line used under the top bar. The "ZK Auto" wordmark is plain text
 * next to it (see Layout.tsx), so it stays sharp and uses your Archivo font.
 */
export default function Logo({ size = 38 }: { size?: number }) {
  return (
    <svg className="brand-mark" viewBox="0 0 44 44" width={size} height={size} aria-hidden="true" focusable="false">
      <rect width="44" height="44" rx="9" fill="#F2C230" />
      <path
        fill="#141B24"
        d="M5 27 L6.5 21.5 Q7.5 19.5 10.5 19 L16 18 Q19 13.5 24 13 L30 13 Q34 13.5 36 18 L37.5 19 Q39.5 20 39.5 22.5 L39.5 27 Q39.5 28 38.5 28 L6 28 Q5 28 5 27 Z"
      />
      <path
        fill="#F2C230"
        d="M17.8 18 Q20 15 24 14.8 L24.6 14.8 L24.6 18 Z M26.6 14.8 L29.8 14.8 Q32.4 15.2 33.8 18 L26.6 18 Z"
      />
      <circle cx="13" cy="28.5" r="4" fill="#141B24" stroke="#F2C230" strokeWidth="1.5" />
      <circle cx="32" cy="28.5" r="4" fill="#141B24" stroke="#F2C230" strokeWidth="1.5" />
      <circle cx="13" cy="28.5" r="1.3" fill="#F2C230" />
      <circle cx="32" cy="28.5" r="1.3" fill="#F2C230" />
      <rect x="5" y="36" width="8" height="2.4" rx="1.2" fill="#141B24" />
      <rect x="18" y="36" width="8" height="2.4" rx="1.2" fill="#141B24" />
      <rect x="31" y="36" width="8" height="2.4" rx="1.2" fill="#141B24" />
    </svg>
  );
}
